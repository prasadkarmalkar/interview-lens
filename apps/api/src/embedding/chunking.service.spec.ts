import { ChunkingService } from './chunking.service';

// Makes a string of numbered words: "w1 w2 w3 ...".
// Numbered words make it easy to see exactly where each chunk starts and ends.
function words(count: number): string {
  return Array.from({ length: count }, (_, i) => `w${i + 1}`).join(' ');
}

describe('ChunkingService', () => {
  let service: ChunkingService;

  beforeEach(() => {
    // chunkString doesn't depend on anything else, so we can just `new` it.
    // No Nest testing module needed.
    service = new ChunkingService();
  });

  describe('chunkString', () => {
    it('returns one chunk when the text is shorter than the chunk size', () => {
      const result = service.chunkString('hello world', 200, 50);

      expect(result).toEqual(['hello world']);
    });

    it('splits text into chunks that overlap', () => {
      // 10 words, chunks of 4, overlapping by 1:
      // each new chunk starts 3 words after the previous one.
      const result = service.chunkString(words(10), 4, 1);

      expect(result).toEqual([
        'w1 w2 w3 w4',
        'w4 w5 w6 w7',
        'w7 w8 w9 w10',
        'w10',
      ]);
    });

    it('collapses extra whitespace and newlines between words', () => {
      const result = service.chunkString('  hello\n\n  world \t again ', 10, 0);

      expect(result).toEqual(['hello world again']);
    });

    it('returns no chunks for empty or blank text', () => {
      expect(service.chunkString('', 200, 50)).toEqual([]);
      expect(service.chunkString('   \n  ', 200, 50)).toEqual([]);
    });

    it('uses the settings the upload flow uses (200 words, 50 overlap)', () => {
      const result = service.chunkString(words(450), 200, 50);

      // Starts at words 1, 151 and 301.
      expect(result).toHaveLength(3);
      expect(result[0].split(' ')).toHaveLength(200);
      expect(result[1].startsWith('w151 ')).toBe(true);
      expect(result[2].endsWith('w450')).toBe(true);
    });
  });
});
