import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { EmbeddingService } from 'src/embedding/embedding.service';
import { GeminiService } from 'src/gemini/gemini.service';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  BEHAVIORAL_QUESTION_COUNT,
  ROLE_SPECIFIC_QUESTION_COUNT_MAX,
  ROLE_SPECIFIC_QUESTION_COUNT_MIN,
  TECHNICAL_QUESTION_COUNT,
} from './questions.constants';
import {
  AnswerEvaluation,
  AnswerEvaluationInput,
  EvaluationResult,
  GapAnalysisResponse,
  GeneratedQuestion,
  PersistedQuestion,
  QuestionCategory,
  QuestionDifficulty,
  SessionResults,
} from './questions.types';

@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly geminiService: GeminiService,
  ) {}

  async getRelavantResumeChunks(
    sessionId: string,
  ): Promise<{ chunks: string[]; jobDescription: string }> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { documents: true },
    });

    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found.`);
    }

    const resumeDocument = session.documents.find(
      (doc) => doc.type === 'RESUME',
    );

    const jobDescription = session.documents.find(
      (doc) => doc.type === 'JOB_DESCRIPTION',
    );

    if (!jobDescription || !resumeDocument) {
      throw new BadRequestException(
        `One or more required documents not found for session ID ${sessionId}.`,
      );
    }

    const resumeChunks = await this.embeddingService.similaritySearch(
      jobDescription.rawText,
      resumeDocument.id,
    );
    return { chunks: resumeChunks, jobDescription: jobDescription.rawText };
  }

  async getGapAnalysis(
    jobDescription: string,
    chunks: string[],
  ): Promise<GapAnalysisResponse> {
    const gapAnalysisPrompt = `
        # You are an expert career coach.
        ## Analyze the following resume chunks in relation to the job description provided. Identify any gaps in skills and give a valid raw JSON response with the following structure:
        {
          "requiredSkills": ["list of required skills from the job description"],
          "candidateStrengths": ["list of strengths from the resume chunks"],
          "skillGaps": ["list of skills that are missing or need improvement based on the job description"]
        }

        ## Job Description:
        ${jobDescription}

        ## Resume Chunks:
        ${chunks.join('\n\n')}
      `;

    const gapAnalysisResponse =
      await this.geminiService.generate(gapAnalysisPrompt);

    const cleanedResponse = gapAnalysisResponse
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/, '')
      .trim();

    try {
      const gapAnalysisJson = JSON.parse(
        cleanedResponse,
      ) as GapAnalysisResponse;
      return gapAnalysisJson;
    } catch {
      throw new InternalServerErrorException(
        `Failed to parse gap analysis response: ${gapAnalysisResponse}.`,
      );
    }
  }

  async getQuestions(
    gapAnalysis: GapAnalysisResponse,
    jobDescription: string,
  ): Promise<GeneratedQuestion[]> {
    const questionsPrompt = `
      # You are an expert career coach.
      ## Based on the following gap analysis and job description, generate a list of interview questions that will help the candidate address their skill gaps.
      Provide the questions around ${
        TECHNICAL_QUESTION_COUNT +
        BEHAVIORAL_QUESTION_COUNT +
        ROLE_SPECIFIC_QUESTION_COUNT_MIN
      }-${
        TECHNICAL_QUESTION_COUNT +
        BEHAVIORAL_QUESTION_COUNT +
        ROLE_SPECIFIC_QUESTION_COUNT_MAX
      } where ${TECHNICAL_QUESTION_COUNT} TECHNICAL, ${BEHAVIORAL_QUESTION_COUNT} BEHAVIORAL, and ${ROLE_SPECIFIC_QUESTION_COUNT_MIN}-${ROLE_SPECIFIC_QUESTION_COUNT_MAX} ROLE_SPECIFIC questions with below JSON structure:
        {
          "question": "The interview question",
          "category": "${Object.values(QuestionCategory).join(' | ')}",
          "difficulty": "${Object.values(QuestionDifficulty).join(' | ')}"  
        }

      ## Gap Analysis:
      ### Required Skills:
      ${gapAnalysis.requiredSkills.join('\n')}

      ### Candidate Strengths:
      ${gapAnalysis.candidateStrengths.join('\n')}

      ### Skill Gaps:
      ${gapAnalysis.skillGaps.join('\n')}

      ## Job Description:
      ${jobDescription}


      # Strictly provide the output in valid JSON format without any additional text or explanation.
    `;

    const questionsResponse =
      await this.geminiService.generate(questionsPrompt);

    const cleanedQuestionsResponse = questionsResponse
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/, '')
      .trim();
    try {
      const generatedQuestions = JSON.parse(
        cleanedQuestionsResponse,
      ) as GeneratedQuestion[];
      return generatedQuestions;
    } catch {
      throw new InternalServerErrorException(
        `Failed to parse generated questions response: ${questionsResponse}.`,
      );
    }
  }

  async buildInterviewQuestions(
    sessionId: string,
  ): Promise<PersistedQuestion[]> {
    // Claim the work atomically. Postgres locks the row for the UPDATE, so if
    // two requests race, only one sees status = ANALYZING and gets count 1.
    // A separate "count questions, then generate" check would let both through
    // during the long Gemini calls below.
    const claim = await this.prisma.session.updateMany({
      where: { id: sessionId, status: 'ANALYZING' },
      data: { status: 'GENERATING' },
    });

    if (claim.count === 0) {
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
        select: { status: true },
      });

      if (!session) {
        throw new NotFoundException(`Session with ID ${sessionId} not found.`);
      }

      if (session.status === 'GENERATING') {
        throw new ConflictException(
          `Questions are already being generated for session ID ${sessionId}.`,
        );
      }

      throw new ConflictException(
        `Questions have already been generated for session ID ${sessionId}.`,
      );
    }

    try {
      const { chunks, jobDescription } =
        await this.getRelavantResumeChunks(sessionId);
      const gapAnalysis = await this.getGapAnalysis(jobDescription, chunks);
      const questions = await this.getQuestions(gapAnalysis, jobDescription);

      const [createdQuestions] = await this.prisma.$transaction([
        this.prisma.question.createManyAndReturn({
          data: questions.map((q, index) => ({
            text: q.question,
            sessionId,
            category: q.category,
            difficulty: q.difficulty,
            orderIndex: index,
          })),
        }),
        this.prisma.session.update({
          where: { id: sessionId },
          data: { status: 'READY' },
        }),
      ]);

      return this.toPersistedQuestions(createdQuestions);
    } catch (error) {
      // Release the claim so the user can retry. The status condition makes
      // sure we only undo our own GENERATING state.
      await this.prisma.session.updateMany({
        where: { id: sessionId, status: 'GENERATING' },
        data: { status: 'ANALYZING' },
      });
      throw error;
    }
  }

  private toPersistedQuestions(
    questions: {
      id: string;
      text: string;
      category: QuestionCategory;
      difficulty: QuestionDifficulty;
      orderIndex: number;
    }[],
  ): PersistedQuestion[] {
    return [...questions]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((q) => ({
        id: q.id,
        question: q.text,
        category: q.category,
        difficulty: q.difficulty,
      }));
  }

  async getQuestionsBySessionId(
    sessionId: string,
  ): Promise<PersistedQuestion[]> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found.`);
    }

    const questions = await this.prisma.question.findMany({
      where: { sessionId },
      orderBy: { orderIndex: 'asc' },
    });

    return questions.map((q) => ({
      id: q.id,
      question: q.text,
      category: q.category,
      difficulty: q.difficulty,
    }));
  }

  async getSessionResults(sessionId: string): Promise<SessionResults> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found.`);
    }

    const questions = await this.prisma.question.findMany({
      where: { sessionId },
      orderBy: { orderIndex: 'asc' },
    });

    const scores = questions
      .map((q) => q.score)
      .filter((score): score is number => score !== null);

    const overallScore =
      scores.length === 0
        ? 0
        : Math.round(
            (scores.reduce((sum, score) => sum + score, 0) / scores.length) *
              100,
          ) / 100;

    return {
      status: session.status,
      questions: questions.map((q) => ({
        id: q.id,
        question: q.text,
        category: q.category,
        difficulty: q.difficulty,
        answerText: q.answerText,
        score: q.score,
        whatWentWell: q.whatWentWell,
        improvements: q.improvements,
        sampleAnswer: q.sampleAnswer,
      })),
      overallScore,
    };
  }

  async addAnswers(
    sessionId: string,
    answers: { questionId: string; answerText: string }[],
  ) {
    await this.prisma.$transaction(
      answers.map((answer) =>
        this.prisma.question.update({
          where: { id: answer.questionId, sessionId },
          data: { answerText: answer.answerText },
        }),
      ),
    );
  }

  async getBatchAnswerEvaluations(
    items: AnswerEvaluationInput[],
    jobDescription: string,
  ): Promise<AnswerEvaluation[]> {
    const evaluationPrompt = `
      # You are an expert career coach.
      ## Evaluate each of the following ${items.length} interview question-and-answer pairs in the context of the provided job description. For each pair, provide a score out of 10, feedback on what went well, areas for improvement, and a sample answer that would be considered ideal.

      ## Job Description:
      ${jobDescription}

      ## Question-Answer Pairs:
      ${items
        .map(
          (item, index) => `
      ### Q${index + 1}
      Question: ${item.question}
      User Answer: ${item.answerText}`,
        )
        .join('\n')}

      # Strictly provide the output as a single valid JSON array with exactly ${items.length} objects, one per question-answer pair above, in the SAME ORDER (the object at array index 0 corresponds to Q1, index 1 to Q2, and so on). Do not include the question text or any identifier in each object — rely only on array order. Each object must have this structure:
      {
        "score": number,
        "whatWentWell": "Feedback on what went well",
        "improvements": "Feedback on areas for improvement",
        "sampleAnswer": "An ideal sample answer"
      }
      Do not include any additional text or explanation outside the JSON array.
    `;

    const evaluationResponse =
      await this.geminiService.generate(evaluationPrompt);

    const cleanedEvaluationResponse = evaluationResponse
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/, '')
      .trim();

    let evaluations: unknown;
    try {
      evaluations = JSON.parse(cleanedEvaluationResponse);
    } catch {
      throw new InternalServerErrorException(
        `Failed to parse answer evaluation response: ${evaluationResponse}.`,
      );
    }

    if (!Array.isArray(evaluations) || evaluations.length !== items.length) {
      throw new InternalServerErrorException(
        `Expected ${items.length} answer evaluations but received ${
          Array.isArray(evaluations)
            ? evaluations.length
            : 'a non-array response'
        }: ${evaluationResponse}.`,
      );
    }

    return evaluations as AnswerEvaluation[];
  }

  async evaluateAnswers(sessionId: string): Promise<EvaluationResult[]> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { documents: true, questions: true },
    });

    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found.`);
    }

    if (session.status === 'COMPLETED') {
      return this.toEvaluationResults(session.questions);
    }

    // Validate before claiming, so these early exits can never leave the
    // session stuck in EVALUATING.
    const jobDescriptionDoc = session.documents.find(
      (doc) => doc.type === 'JOB_DESCRIPTION',
    );

    if (!jobDescriptionDoc) {
      throw new BadRequestException(
        `Job description document not found for session ID ${sessionId}.`,
      );
    }

    const jobDescription = jobDescriptionDoc.rawText;

    const answeredQuestions = session.questions.filter(
      (q): q is typeof q & { answerText: string } => !!q.answerText,
    );

    if (answeredQuestions.length === 0) {
      return [];
    }

    // Same atomic claim as in buildInterviewQuestions.
    const claim = await this.prisma.session.updateMany({
      where: { id: sessionId, status: { in: ['READY', 'INTERVIEWING'] } },
      data: { status: 'EVALUATING' },
    });

    if (claim.count === 0) {
      const current = await this.prisma.session.findUnique({
        where: { id: sessionId },
        include: { questions: true },
      });

      // Another request finished evaluating between our read and our claim:
      // return its results instead of failing.
      if (current?.status === 'COMPLETED') {
        return this.toEvaluationResults(current.questions);
      }

      if (current?.status === 'EVALUATING') {
        throw new ConflictException(
          `Answers are already being evaluated for session ID ${sessionId}.`,
        );
      }

      throw new ConflictException(
        `Session ID ${sessionId} is not ready for evaluation.`,
      );
    }

    try {
      const evaluations = await this.getBatchAnswerEvaluations(
        answeredQuestions.map((q) => ({
          question: q.text,
          answerText: q.answerText,
        })),
        jobDescription,
      );

      const validEvaluations = answeredQuestions.map((question, index) => ({
        questionId: question.id,
        ...evaluations[index],
      }));

      await this.prisma.$transaction([
        ...validEvaluations.map((evalResult) =>
          this.prisma.question.update({
            where: { id: evalResult.questionId, sessionId },
            data: {
              score: evalResult.score,
              whatWentWell: evalResult.whatWentWell,
              improvements: evalResult.improvements,
              sampleAnswer: evalResult.sampleAnswer,
            },
          }),
        ),
        this.prisma.session.update({
          where: { id: sessionId },
          data: { status: 'COMPLETED' },
        }),
      ]);

      return validEvaluations;
    } catch (error) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, status: 'EVALUATING' },
        data: { status: 'READY' },
      });
      throw error;
    }
  }

  private toEvaluationResults(
    questions: {
      id: string;
      score: number | null;
      whatWentWell: string | null;
      improvements: string | null;
      sampleAnswer: string | null;
    }[],
  ): EvaluationResult[] {
    return questions
      .filter((q): q is typeof q & { score: number } => q.score !== null)
      .map((q) => ({
        questionId: q.id,
        score: q.score,
        whatWentWell: q.whatWentWell ?? '',
        improvements: q.improvements ?? '',
        sampleAnswer: q.sampleAnswer ?? '',
      }));
  }
}
