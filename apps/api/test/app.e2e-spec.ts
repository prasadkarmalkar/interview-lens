import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { EmbeddingService } from '../src/embedding/embedding.service';
import { GeminiService } from '../src/gemini/gemini.service';
import { PrismaService } from '../src/prisma/prisma.service';

jest.mock('@xenova/transformers', () => ({ pipeline: jest.fn() }));

// End-to-end tests start the real Nest app (routing, controllers, validation,
// the file upload limits) and send real HTTP requests to it with supertest.
// Only the outside world is faked: the database, the embedding model and
// Gemini. So these tests need no Postgres, no network and no API key.

const prisma = {
  session: {
    create: jest.fn(),
    findUnique: jest.fn(),
    updateMany: jest.fn(),
  },
  chunk: { createMany: jest.fn(), findMany: jest.fn() },
  question: { findMany: jest.fn() },
  $executeRaw: jest.fn(),
};
const embeddingService = { getEmbeddings: jest.fn() };
const geminiService = { generateJson: jest.fn() };

const VALID_JD = 'We are hiring a senior React developer.';

describe('InterviewLens API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      // Swap the real providers for the fakes above.
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(EmbeddingService)
      .useValue(embeddingService)
      .overrideProvider(GeminiService)
      .useValue(geminiService)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api'); // same as main.ts
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('GET /api/health says the API is up', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok', app: 'InterviewLens API' });
  });

  describe('POST /api/upload', () => {
    it('creates a session from a text resume and a job description', async () => {
      prisma.session.create.mockResolvedValue({
        id: 'session-1',
        status: 'ANALYZING',
        documents: [
          { id: 'jd-doc', type: 'JOB_DESCRIPTION', rawText: VALID_JD },
          { id: 'resume-doc', type: 'RESUME', rawText: 'My resume' },
        ],
      });
      prisma.chunk.findMany.mockResolvedValue([
        { id: 'chunk-1', content: 'My resume' },
      ]);
      embeddingService.getEmbeddings.mockResolvedValue([0.5, 0.25]);

      const response = await request(app.getHttpServer())
        .post('/api/upload')
        .field('jobDescription', VALID_JD)
        .attach('resume', Buffer.from('My resume'), {
          filename: 'resume.txt',
          contentType: 'text/plain',
        })
        .expect(201);

      expect(response.body).toMatchObject({
        sessionId: 'session-1',
        status: 'ANALYZING',
      });
    });

    it('returns 400 with a clear message when the job description is too short', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/upload')
        .field('jobDescription', 'Too short')
        .attach('resume', Buffer.from('My resume'), {
          filename: 'resume.txt',
          contentType: 'text/plain',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        message: 'Job description must be at least 10 characters long.',
      });
      expect(prisma.session.create).not.toHaveBeenCalled();
    });

    it('returns 400 when the resume is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/upload')
        .field('jobDescription', VALID_JD)
        .expect(400);

      expect(response.body).toMatchObject({
        message: 'Resume file is required.',
      });
    });

    it('returns 400 for an unsupported file type', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/upload')
        .field('jobDescription', VALID_JD)
        .attach('resume', Buffer.from('fake image'), {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        message: 'Unsupported file type: image/png',
      });
    });

    it('returns 413 for a resume over 5 MB', async () => {
      const sixMegabytes = Buffer.alloc(6 * 1024 * 1024, 'a');

      await request(app.getHttpServer())
        .post('/api/upload')
        .field('jobDescription', VALID_JD)
        .attach('resume', sixMegabytes, {
          filename: 'resume.txt',
          contentType: 'text/plain',
        })
        .expect(413);
    });
  });

  describe('sessions', () => {
    it('POST generate-questions returns 409 while another request is generating', async () => {
      prisma.session.updateMany.mockResolvedValue({ count: 0 });
      prisma.session.findUnique.mockResolvedValue({ status: 'GENERATING' });

      const response = await request(app.getHttpServer())
        .post('/api/sessions/session-1/generate-questions')
        .expect(409);

      const body = response.body as { message: string };
      expect(body.message).toContain('Questions are already being generated');
      expect(geminiService.generateJson).not.toHaveBeenCalled();
    });

    it('PATCH answers returns 400 for a malformed body', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/sessions/session-1/answers')
        .send([{ answerText: 'No question id' }])
        .expect(400);

      const body = response.body as { message: string };
      expect(body.message).toMatch(/^Invalid answers: /);
    });

    it('GET results returns 404 for an unknown session', async () => {
      prisma.session.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get('/api/sessions/does-not-exist/results')
        .expect(404);
    });

    it('GET results returns the questions and the overall score', async () => {
      prisma.session.findUnique.mockResolvedValue({ status: 'COMPLETED' });
      prisma.question.findMany.mockResolvedValue([
        {
          id: 'q1',
          text: 'What is a hook?',
          category: 'TECHNICAL',
          difficulty: 'EASY',
          answerText: 'A function',
          score: 6,
          whatWentWell: 'Correct',
          improvements: 'Give an example',
          sampleAnswer: 'Hooks let components use state...',
        },
      ]);

      const response = await request(app.getHttpServer())
        .get('/api/sessions/session-1/results')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'COMPLETED',
        overallScore: 6,
        questions: [{ id: 'q1', question: 'What is a hook?', score: 6 }],
      });
    });
  });
});
