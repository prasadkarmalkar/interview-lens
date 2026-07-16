import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { EmbeddingService } from 'src/embedding/embedding.service';
import { GeminiService } from 'src/gemini/gemini.service';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  GapAnalysisResponse,
  GeneratedQuestion,
  QuestionCategory,
  QuestionDifficulty,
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
      throw new InternalServerErrorException(
        `Session with ID ${sessionId} not found.`,
      );
    }

    const resumeDocument = session.documents.find(
      (doc) => doc.type === 'RESUME',
    );

    const jobDescription = session.documents.find(
      (doc) => doc.type === 'JOB_DESCRIPTION',
    );

    if (!jobDescription || !resumeDocument) {
      throw new InternalServerErrorException(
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
      Provide the questions around 12-15 where 5 TECHNICAL, 5 BEHAVIORAL, and 3-5 ROLE_SPECIFIC questions with below JSON structure:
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
  ): Promise<GeneratedQuestion[]> {
    const { chunks, jobDescription } =
      await this.getRelavantResumeChunks(sessionId);
    const gapAnalysis = await this.getGapAnalysis(jobDescription, chunks);
    const questions = await this.getQuestions(gapAnalysis, jobDescription);
    return questions;
  }
}
