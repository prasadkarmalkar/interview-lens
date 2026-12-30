import { InternalServerErrorException } from '@nestjs/common';
import { ChunkingService } from '../embedding/chunking.service';
import { EmbeddingService } from '../embedding/embedding.service';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentService } from './document.service';
import { UploadService } from './upload.service';

jest.mock('@xenova/transformers', () => ({ pipeline: jest.fn() }));

// DocumentService and ChunkingService are fast and have no side effects, so
// these tests use the real ones. Only the database and the embedding model
// (slow, external) are replaced with fakes.
function createMocks() {
  const prisma = {
    session: { create: jest.fn() },
    chunk: { createMany: jest.fn(), findMany: jest.fn() },
    $executeRaw: jest.fn(),
  };
  const embeddingService = { getEmbeddings: jest.fn() };

  const service = new UploadService(
    prisma as unknown as PrismaService,
    new DocumentService(),
    new ChunkingService(),
    embeddingService as unknown as EmbeddingService,
  );

  return { service, prisma, embeddingService };
}

function textFile(content: string) {
  return {
    mimetype: 'text/plain',
    buffer: Buffer.from(content, 'utf-8'),
  } as Express.Multer.File;
}

// "w1 w2 ... wN": long enough to need more than one 200-word chunk.
function words(count: number) {
  return Array.from({ length: count }, (_, i) => `w${i + 1}`).join(' ');
}

const createdSession = {
  id: 'session-1',
  status: 'ANALYZING',
  documents: [
    { id: 'jd-doc', type: 'JOB_DESCRIPTION', rawText: 'A React job' },
    { id: 'resume-doc', type: 'RESUME', rawText: words(250) },
  ],
};

describe('UploadService', () => {
  let mocks: ReturnType<typeof createMocks>;

  beforeEach(() => {
    mocks = createMocks();
    mocks.prisma.session.create.mockResolvedValue(createdSession);
    mocks.prisma.chunk.findMany.mockResolvedValue([
      { id: 'chunk-1', content: 'first chunk' },
      { id: 'chunk-2', content: 'second chunk' },
    ]);
    mocks.embeddingService.getEmbeddings.mockResolvedValue([0.5, 0.25]);
  });

  describe('createSession', () => {
    it('creates an ANALYZING session with the cleaned-up job description and resume', async () => {
      await mocks.service.createSession(
        'A React\tjob',
        textFile('  My resume  '),
      );

      expect(mocks.prisma.session.create).toHaveBeenCalledWith({
        data: {
          status: 'ANALYZING',
          documents: {
            create: [
              { type: 'JOB_DESCRIPTION', rawText: 'A React job' },
              { type: 'RESUME', rawText: 'My resume' },
            ],
          },
        },
        include: { documents: true },
      });
    });

    it('splits the resume into chunks and saves them in order', async () => {
      await mocks.service.createSession('A React job', textFile(words(250)));

      // 250 words, 200 per chunk, 50 overlap: chunks start at w1 and w151.
      const [{ data }] = mocks.prisma.chunk.createMany.mock.calls[0] as [
        { data: { content: string; documentId: string; chunkIndex: number }[] },
      ];
      expect(data).toHaveLength(2);
      expect(data[0]).toMatchObject({
        documentId: 'resume-doc',
        chunkIndex: 0,
      });
      expect(data[1]).toMatchObject({
        documentId: 'resume-doc',
        chunkIndex: 1,
      });
      expect(data[1].content.startsWith('w151 ')).toBe(true);
    });

    it('stores an embedding for every chunk', async () => {
      await mocks.service.createSession('A React job', textFile('My resume'));

      expect(mocks.embeddingService.getEmbeddings).toHaveBeenCalledWith(
        'first chunk',
      );
      expect(mocks.embeddingService.getEmbeddings).toHaveBeenCalledWith(
        'second chunk',
      );

      // $executeRaw is a tagged template: prisma.$executeRaw`...${a}...${b}`.
      // Jest sees it as a call with (the SQL pieces, a, b).
      expect(mocks.prisma.$executeRaw).toHaveBeenCalledTimes(2);
      const [, vector, chunkId] = mocks.prisma.$executeRaw.mock.calls[0] as [
        TemplateStringsArray,
        string,
        string,
      ];
      expect(vector).toBe('[0.5,0.25]');
      expect(chunkId).toBe('chunk-1');
    });

    it('returns the session id, status and document sizes', async () => {
      const result = await mocks.service.createSession(
        'A React job',
        textFile('My resume'),
      );

      expect(result).toEqual({
        sessionId: 'session-1',
        status: 'ANALYZING',
        documents: [
          { id: 'jd-doc', type: 'JOB_DESCRIPTION', textLength: 11 },
          { id: 'resume-doc', type: 'RESUME', textLength: words(250).length },
        ],
      });
    });

    it('does not create a session when the resume cannot be read', async () => {
      const imageFile = {
        mimetype: 'image/png',
        buffer: Buffer.from(''),
      } as Express.Multer.File;

      await expect(
        mocks.service.createSession('A React job', imageFile),
      ).rejects.toThrow('Unsupported file type');
      expect(mocks.prisma.session.create).not.toHaveBeenCalled();
    });

    it('throws 500 if the saved session has no resume document', async () => {
      mocks.prisma.session.create.mockResolvedValue({
        ...createdSession,
        documents: [createdSession.documents[0]],
      });

      await expect(
        mocks.service.createSession('A React job', textFile('My resume')),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});
