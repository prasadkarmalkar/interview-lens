import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EmbeddingService } from '../embedding/embedding.service';
import { GeminiService } from '../gemini/gemini.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from './questions.service';

// EmbeddingService imports @xenova/transformers, which Jest can't load (it's an
// ES module) and which would download an AI model. We replace it with a fake.
jest.mock('@xenova/transformers', () => ({ pipeline: jest.fn() }));

// Fake versions of everything QuestionsService depends on. Each method is a
// jest.fn(), so a test can decide what it returns and check how it was called.
function createMocks() {
  const prisma = {
    session: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    question: {
      createManyAndReturn: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const embeddingService = { similaritySearch: jest.fn() };
  const geminiService = { generateJson: jest.fn() };

  const service = new QuestionsService(
    prisma as unknown as PrismaService,
    embeddingService as unknown as EmbeddingService,
    geminiService as unknown as GeminiService,
  );

  return { service, prisma, embeddingService, geminiService };
}

const SESSION_ID = 'session-1';

const documents = [
  { id: 'resume-doc', type: 'RESUME', rawText: 'My resume' },
  { id: 'jd-doc', type: 'JOB_DESCRIPTION', rawText: 'The job description' },
];

const gapAnalysis = {
  requiredSkills: ['React'],
  candidateStrengths: ['TypeScript'],
  skillGaps: ['Testing'],
};

const generatedQuestions = [
  { question: 'What is a hook?', category: 'TECHNICAL', difficulty: 'EASY' },
  {
    question: 'Tell me about a conflict.',
    category: 'BEHAVIORAL',
    difficulty: 'MEDIUM',
  },
];

function evaluation(score: number) {
  return {
    score,
    whatWentWell: 'Good',
    improvements: 'More detail',
    sampleAnswer: 'Sample',
  };
}

describe('QuestionsService', () => {
  let mocks: ReturnType<typeof createMocks>;

  beforeEach(() => {
    mocks = createMocks();
  });

  describe('buildInterviewQuestions', () => {
    // Sets up the "everything works" path. Tests that need a failure
    // override one of these afterwards.
    function givenGenerationSucceeds() {
      const { prisma, embeddingService, geminiService } = mocks;
      prisma.session.updateMany.mockResolvedValue({ count: 1 });
      prisma.session.findUnique.mockResolvedValue({
        id: SESSION_ID,
        documents,
      });
      embeddingService.similaritySearch.mockResolvedValue(['chunk 1']);
      geminiService.generateJson
        .mockResolvedValueOnce(gapAnalysis)
        .mockResolvedValueOnce(generatedQuestions);
      // The database may return rows in any order; the service sorts them.
      prisma.$transaction.mockResolvedValue([
        [
          {
            id: 'q2',
            text: 'Tell me about a conflict.',
            category: 'BEHAVIORAL',
            difficulty: 'MEDIUM',
            orderIndex: 1,
          },
          {
            id: 'q1',
            text: 'What is a hook?',
            category: 'TECHNICAL',
            difficulty: 'EASY',
            orderIndex: 0,
          },
        ],
        {},
      ]);
    }

    it('claims the session by moving it from ANALYZING to GENERATING', async () => {
      givenGenerationSucceeds();

      await mocks.service.buildInterviewQuestions(SESSION_ID);

      expect(mocks.prisma.session.updateMany).toHaveBeenCalledWith({
        where: { id: SESSION_ID, status: 'ANALYZING' },
        data: { status: 'GENERATING' },
      });
    });

    it('searches the resume with the job description', async () => {
      givenGenerationSucceeds();

      await mocks.service.buildInterviewQuestions(SESSION_ID);

      expect(mocks.embeddingService.similaritySearch).toHaveBeenCalledWith(
        'The job description',
        'resume-doc',
      );
    });

    it('saves the questions in order and marks the session READY', async () => {
      givenGenerationSucceeds();

      await mocks.service.buildInterviewQuestions(SESSION_ID);

      expect(mocks.prisma.question.createManyAndReturn).toHaveBeenCalledWith({
        data: [
          {
            text: 'What is a hook?',
            sessionId: SESSION_ID,
            category: 'TECHNICAL',
            difficulty: 'EASY',
            orderIndex: 0,
          },
          {
            text: 'Tell me about a conflict.',
            sessionId: SESSION_ID,
            category: 'BEHAVIORAL',
            difficulty: 'MEDIUM',
            orderIndex: 1,
          },
        ],
      });
      expect(mocks.prisma.session.update).toHaveBeenCalledWith({
        where: { id: SESSION_ID },
        data: { status: 'READY' },
      });
    });

    it('returns the saved questions sorted by their order', async () => {
      givenGenerationSucceeds();

      const result = await mocks.service.buildInterviewQuestions(SESSION_ID);

      expect(result).toEqual([
        {
          id: 'q1',
          question: 'What is a hook?',
          category: 'TECHNICAL',
          difficulty: 'EASY',
        },
        {
          id: 'q2',
          question: 'Tell me about a conflict.',
          category: 'BEHAVIORAL',
          difficulty: 'MEDIUM',
        },
      ]);
    });

    it('throws 404 when the session does not exist', async () => {
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 0 });
      mocks.prisma.session.findUnique.mockResolvedValue(null);

      await expect(
        mocks.service.buildInterviewQuestions(SESSION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws 409 when another request is already generating', async () => {
      // The claim found nothing to update, because the status had already
      // been changed to GENERATING by the other request.
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 0 });
      mocks.prisma.session.findUnique.mockResolvedValue({
        status: 'GENERATING',
      });

      await expect(
        mocks.service.buildInterviewQuestions(SESSION_ID),
      ).rejects.toThrow('Questions are already being generated');
      expect(mocks.geminiService.generateJson).not.toHaveBeenCalled();
    });

    it('throws 409 when the questions were already generated', async () => {
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 0 });
      mocks.prisma.session.findUnique.mockResolvedValue({ status: 'READY' });

      await expect(
        mocks.service.buildInterviewQuestions(SESSION_ID),
      ).rejects.toThrow('Questions have already been generated');
      expect(mocks.geminiService.generateJson).not.toHaveBeenCalled();
    });

    it('puts the session back to ANALYZING when Gemini fails, so the user can retry', async () => {
      givenGenerationSucceeds();
      mocks.geminiService.generateJson.mockReset();
      mocks.geminiService.generateJson.mockRejectedValue(
        new Error('Gemini down'),
      );

      await expect(
        mocks.service.buildInterviewQuestions(SESSION_ID),
      ).rejects.toThrow('Gemini down');

      // Second updateMany call = the rollback.
      expect(mocks.prisma.session.updateMany).toHaveBeenLastCalledWith({
        where: { id: SESSION_ID, status: 'GENERATING' },
        data: { status: 'ANALYZING' },
      });
      expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rolls back and throws 400 when a document is missing', async () => {
      givenGenerationSucceeds();
      mocks.prisma.session.findUnique.mockResolvedValue({
        id: SESSION_ID,
        documents: [documents[0]], // resume only, no job description
      });

      await expect(
        mocks.service.buildInterviewQuestions(SESSION_ID),
      ).rejects.toThrow(BadRequestException);
      expect(mocks.prisma.session.updateMany).toHaveBeenLastCalledWith({
        where: { id: SESSION_ID, status: 'GENERATING' },
        data: { status: 'ANALYZING' },
      });
    });
  });

  describe('evaluateAnswers', () => {
    const answeredQuestions = [
      { id: 'q1', text: 'Question 1', answerText: 'Answer 1', score: null },
      { id: 'q2', text: 'Question 2', answerText: null, score: null }, // skipped
      { id: 'q3', text: 'Question 3', answerText: 'Answer 3', score: null },
    ];

    function givenSession(overrides: Record<string, unknown> = {}) {
      mocks.prisma.session.findUnique.mockResolvedValueOnce({
        id: SESSION_ID,
        status: 'READY',
        documents,
        questions: answeredQuestions,
        ...overrides,
      });
    }

    it('throws 404 when the session does not exist', async () => {
      mocks.prisma.session.findUnique.mockResolvedValue(null);

      await expect(mocks.service.evaluateAnswers(SESSION_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns the saved results without calling Gemini when already COMPLETED', async () => {
      givenSession({
        status: 'COMPLETED',
        questions: [
          {
            id: 'q1',
            score: 8,
            whatWentWell: 'Good',
            improvements: 'More',
            sampleAnswer: 'Sample',
          },
          {
            id: 'q2',
            score: null,
            whatWentWell: null,
            improvements: null,
            sampleAnswer: null,
          },
        ],
      });

      const result = await mocks.service.evaluateAnswers(SESSION_ID);

      expect(result).toEqual([
        {
          questionId: 'q1',
          score: 8,
          whatWentWell: 'Good',
          improvements: 'More',
          sampleAnswer: 'Sample',
        },
      ]);
      expect(mocks.geminiService.generateJson).not.toHaveBeenCalled();
    });

    it('throws 400 without claiming the session when the job description is missing', async () => {
      givenSession({ documents: [documents[0]] });

      await expect(mocks.service.evaluateAnswers(SESSION_ID)).rejects.toThrow(
        BadRequestException,
      );
      expect(mocks.prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it('returns an empty list when nothing was answered', async () => {
      givenSession({
        questions: [
          { id: 'q1', text: 'Question 1', answerText: '', score: null },
        ],
      });

      await expect(mocks.service.evaluateAnswers(SESSION_ID)).resolves.toEqual(
        [],
      );
      expect(mocks.prisma.session.updateMany).not.toHaveBeenCalled();
      expect(mocks.geminiService.generateJson).not.toHaveBeenCalled();
    });

    it('scores only the answered questions and saves each score on the right question', async () => {
      givenSession();
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 1 });
      mocks.geminiService.generateJson.mockResolvedValue([
        evaluation(7),
        evaluation(9),
      ]);

      const result = await mocks.service.evaluateAnswers(SESSION_ID);

      // The prompt contains the answered questions, but not the skipped one.
      const [prompt, , label] = mocks.geminiService.generateJson.mock
        .calls[0] as [string, unknown, string];
      expect(label).toBe('answer evaluation');
      expect(prompt).toContain('Answer 1');
      expect(prompt).toContain('Answer 3');
      expect(prompt).not.toContain('Question 2');

      // Evaluation 0 belongs to q1 and evaluation 1 to q3.
      expect(result).toEqual([
        { questionId: 'q1', ...evaluation(7) },
        { questionId: 'q3', ...evaluation(9) },
      ]);
      expect(mocks.prisma.question.update).toHaveBeenCalledWith({
        where: { id: 'q3', sessionId: SESSION_ID },
        data: evaluation(9),
      });
      expect(mocks.prisma.session.update).toHaveBeenCalledWith({
        where: { id: SESSION_ID },
        data: { status: 'COMPLETED' },
      });
    });

    it('claims the session by moving it to EVALUATING', async () => {
      givenSession();
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 1 });
      mocks.geminiService.generateJson.mockResolvedValue([
        evaluation(7),
        evaluation(9),
      ]);

      await mocks.service.evaluateAnswers(SESSION_ID);

      expect(mocks.prisma.session.updateMany).toHaveBeenCalledWith({
        where: { id: SESSION_ID, status: { in: ['READY', 'INTERVIEWING'] } },
        data: { status: 'EVALUATING' },
      });
    });

    it('returns the other request’s results when it finished first', async () => {
      givenSession();
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 0 });
      mocks.prisma.session.findUnique.mockResolvedValueOnce({
        status: 'COMPLETED',
        questions: [
          {
            id: 'q1',
            score: 6,
            whatWentWell: 'Ok',
            improvements: 'More',
            sampleAnswer: 'Sample',
          },
        ],
      });

      const result = await mocks.service.evaluateAnswers(SESSION_ID);

      expect(result).toEqual([
        {
          questionId: 'q1',
          score: 6,
          whatWentWell: 'Ok',
          improvements: 'More',
          sampleAnswer: 'Sample',
        },
      ]);
      expect(mocks.geminiService.generateJson).not.toHaveBeenCalled();
    });

    it('throws 409 when another request is already evaluating', async () => {
      givenSession();
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 0 });
      mocks.prisma.session.findUnique.mockResolvedValueOnce({
        status: 'EVALUATING',
        questions: [],
      });

      await expect(mocks.service.evaluateAnswers(SESSION_ID)).rejects.toThrow(
        'Answers are already being evaluated',
      );
    });

    it('throws 409 when the session is not ready yet', async () => {
      givenSession({ status: 'GENERATING' });
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 0 });
      mocks.prisma.session.findUnique.mockResolvedValueOnce({
        status: 'GENERATING',
        questions: [],
      });

      await expect(mocks.service.evaluateAnswers(SESSION_ID)).rejects.toThrow(
        ConflictException,
      );
    });

    it('puts the session back to READY when Gemini fails', async () => {
      givenSession();
      mocks.prisma.session.updateMany.mockResolvedValue({ count: 1 });
      mocks.geminiService.generateJson.mockRejectedValue(
        new Error('Gemini down'),
      );

      await expect(mocks.service.evaluateAnswers(SESSION_ID)).rejects.toThrow(
        'Gemini down',
      );
      expect(mocks.prisma.session.updateMany).toHaveBeenLastCalledWith({
        where: { id: SESSION_ID, status: 'EVALUATING' },
        data: { status: 'READY' },
      });
    });
  });

  describe('getSessionResults', () => {
    function question(id: string, score: number | null) {
      return {
        id,
        text: `Question ${id}`,
        category: 'TECHNICAL',
        difficulty: 'EASY',
        answerText: 'An answer',
        score,
        whatWentWell: null,
        improvements: null,
        sampleAnswer: null,
      };
    }

    it('throws 404 when the session does not exist', async () => {
      mocks.prisma.session.findUnique.mockResolvedValue(null);

      await expect(mocks.service.getSessionResults(SESSION_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('averages the scores, ignores unscored questions and rounds to 2 decimals', async () => {
      mocks.prisma.session.findUnique.mockResolvedValue({
        status: 'COMPLETED',
      });
      mocks.prisma.question.findMany.mockResolvedValue([
        question('q1', 7),
        question('q2', 8),
        question('q3', null),
        question('q4', 8),
      ]);

      const result = await mocks.service.getSessionResults(SESSION_ID);

      expect(result.overallScore).toBe(7.67); // (7 + 8 + 8) / 3 = 7.666...
      expect(result.status).toBe('COMPLETED');
      expect(result.questions).toHaveLength(4);
      expect(result.questions[0]).toMatchObject({
        id: 'q1',
        question: 'Question q1',
        score: 7,
      });
    });

    it('gives an overall score of 0 when nothing is scored yet', async () => {
      mocks.prisma.session.findUnique.mockResolvedValue({ status: 'READY' });
      mocks.prisma.question.findMany.mockResolvedValue([question('q1', null)]);

      const result = await mocks.service.getSessionResults(SESSION_ID);

      expect(result.overallScore).toBe(0);
    });
  });

  describe('getQuestionsBySessionId', () => {
    it('throws 404 when the session does not exist', async () => {
      mocks.prisma.session.findUnique.mockResolvedValue(null);

      await expect(
        mocks.service.getQuestionsBySessionId(SESSION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns the questions in order, in the API shape', async () => {
      mocks.prisma.session.findUnique.mockResolvedValue({ id: SESSION_ID });
      mocks.prisma.question.findMany.mockResolvedValue([
        {
          id: 'q1',
          text: 'What is a hook?',
          category: 'TECHNICAL',
          difficulty: 'EASY',
        },
      ]);

      const result = await mocks.service.getQuestionsBySessionId(SESSION_ID);

      expect(mocks.prisma.question.findMany).toHaveBeenCalledWith({
        where: { sessionId: SESSION_ID },
        orderBy: { orderIndex: 'asc' },
      });
      expect(result).toEqual([
        {
          id: 'q1',
          question: 'What is a hook?',
          category: 'TECHNICAL',
          difficulty: 'EASY',
        },
      ]);
    });
  });

  describe('addAnswers', () => {
    it('saves every answer in one transaction, scoped to the session', async () => {
      // Prisma's update() returns a "pending query"; here, a marker string.
      mocks.prisma.question.update.mockImplementation(
        ({ where }: { where: { id: string } }) => `update ${where.id}`,
      );

      await mocks.service.addAnswers(SESSION_ID, [
        { questionId: 'q1', answerText: 'First' },
        { questionId: 'q2', answerText: 'Second' },
      ]);

      expect(mocks.prisma.question.update).toHaveBeenCalledWith({
        where: { id: 'q1', sessionId: SESSION_ID },
        data: { answerText: 'First' },
      });
      // Both updates went into a single $transaction call.
      expect(mocks.prisma.$transaction).toHaveBeenCalledWith([
        'update q1',
        'update q2',
      ]);
    });
  });
});
