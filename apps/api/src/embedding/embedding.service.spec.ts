import { pipeline } from '@xenova/transformers';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingService } from './embedding.service';

// The real pipeline() downloads and runs an AI model. The fake returns an
// "extractor" function that gives back a fixed vector.
const mockExtractor = jest.fn();
jest.mock('@xenova/transformers', () => ({
  pipeline: jest.fn(),
}));

describe('EmbeddingService', () => {
  let service: EmbeddingService;
  let prisma: { $queryRaw: jest.Mock };

  beforeEach(async () => {
    // The model returns a Float32Array. 0.5 and 0.25 are exact in float32,
    // so the test can compare them without rounding issues.
    mockExtractor.mockResolvedValue({ data: new Float32Array([0.5, 0.25]) });
    jest.mocked(pipeline).mockResolvedValue(mockExtractor as never);

    prisma = { $queryRaw: jest.fn() };
    service = new EmbeddingService(prisma as unknown as PrismaService);
    await service.onModuleInit(); // Nest calls this when the app starts
  });

  it('loads the all-MiniLM-L6-v2 model on startup', () => {
    expect(pipeline).toHaveBeenCalledWith(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2',
    );
  });

  describe('getEmbeddings', () => {
    it('returns the vector as a plain array of numbers', async () => {
      const result = await service.getEmbeddings('React developer');

      expect(result).toEqual([0.5, 0.25]);
      expect(Array.isArray(result)).toBe(true);
    });

    it('asks for one mean-pooled, normalized vector', async () => {
      await service.getEmbeddings('React developer');

      expect(mockExtractor).toHaveBeenCalledWith('React developer', {
        pooling: 'mean',
        normalize: true,
      });
    });
  });

  describe('similaritySearch', () => {
    it('embeds the query and returns the content of the closest chunks', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { content: 'closest chunk' },
        { content: 'second closest' },
      ]);

      const result = await service.similaritySearch('React job', 'resume-doc');

      expect(mockExtractor).toHaveBeenCalledWith(
        'React job',
        expect.any(Object),
      );
      expect(result).toEqual(['closest chunk', 'second closest']);
    });

    it('searches only the given document, using the query vector', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.similaritySearch('React job', 'resume-doc');

      // Tagged template call: (SQL pieces, documentId, vector).
      const [sql, documentId, vector] = prisma.$queryRaw.mock.calls[0] as [
        TemplateStringsArray,
        string,
        string,
      ];
      expect(documentId).toBe('resume-doc');
      expect(vector).toBe('[0.5,0.25]');
      expect(sql.join('?')).toContain('LIMIT 5');
    });
  });
});
