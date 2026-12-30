import { BadRequestException, Logger } from '@nestjs/common';
import { DocumentService } from './document.service';

// A fake PDF parser: each test decides what getText() returns or throws, and
// can check that destroy() was called.
const mockGetText = jest.fn();
const mockDestroy = jest.fn();
jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    getText: () => mockGetText() as unknown,
    destroy: () => mockDestroy() as unknown,
  })),
}));

// Builds the object Multer gives us for an uploaded file. Only the fields
// DocumentService reads are filled in.
function uploadedFile(mimetype: string, content: string) {
  return {
    mimetype,
    buffer: Buffer.from(content, 'utf-8'),
  } as Express.Multer.File;
}

const LONG_TEXT =
  'Senior React developer with five years of experience building web apps.';

describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(() => {
    service = new DocumentService();
    mockGetText.mockReset();
    mockDestroy.mockReset().mockResolvedValue(undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('extractText', () => {
    it('reads a plain text file as UTF-8', async () => {
      const file = uploadedFile('text/plain', 'Café résumé');

      await expect(service.extractText(file)).resolves.toBe('Café résumé');
    });

    it('rejects file types other than PDF and plain text', async () => {
      const file = uploadedFile('image/png', 'not really an image');

      await expect(service.extractText(file)).rejects.toThrow(
        'Unsupported file type: image/png',
      );
    });

    it('returns the trimmed text of a PDF', async () => {
      mockGetText.mockResolvedValue({ text: `  ${LONG_TEXT}\n` });

      await expect(
        service.extractText(uploadedFile('application/pdf', '%PDF')),
      ).resolves.toBe(LONG_TEXT);
    });

    it('rejects a PDF with too little text, such as a scanned image', async () => {
      mockGetText.mockResolvedValue({ text: 'Too short' });

      await expect(
        service.extractText(uploadedFile('application/pdf', '%PDF')),
      ).rejects.toThrow('Could not extract readable text from the PDF');
    });

    it('rejects a PDF the parser cannot read', async () => {
      mockGetText.mockRejectedValue(new Error('Invalid PDF structure'));

      await expect(
        service.extractText(uploadedFile('application/pdf', 'garbage')),
      ).rejects.toThrow('Failed to parse PDF. Please try a different file.');
    });

    describe('cleans up the PDF parser', () => {
      it('after a successful read', async () => {
        mockGetText.mockResolvedValue({ text: LONG_TEXT });

        await service.extractText(uploadedFile('application/pdf', '%PDF'));

        expect(mockDestroy).toHaveBeenCalledTimes(1);
      });

      it('when the PDF has too little text', async () => {
        mockGetText.mockResolvedValue({ text: 'Too short' });

        await expect(
          service.extractText(uploadedFile('application/pdf', '%PDF')),
        ).rejects.toThrow(BadRequestException);

        expect(mockDestroy).toHaveBeenCalledTimes(1);
      });

      it('when the parser fails', async () => {
        mockGetText.mockRejectedValue(new Error('Invalid PDF structure'));

        await expect(
          service.extractText(uploadedFile('application/pdf', 'garbage')),
        ).rejects.toThrow(BadRequestException);

        expect(mockDestroy).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('sanitizeText', () => {
    it('turns Windows and old Mac line endings into \\n', () => {
      expect(service.sanitizeText('a\r\nb\rc')).toBe('a\nb\nc');
    });

    it('turns tabs into spaces', () => {
      expect(service.sanitizeText('a\tb')).toBe('a b');
    });

    it('shrinks runs of 3 or more spaces to 2', () => {
      expect(service.sanitizeText('a     b')).toBe('a  b');
      expect(service.sanitizeText('a  b')).toBe('a  b'); // 2 stays 2
    });

    it('keeps at most 3 line breaks in a row', () => {
      expect(service.sanitizeText('a\n\n\n\n\n\nb')).toBe('a\n\n\nb');
    });

    it('trims the start and end', () => {
      expect(service.sanitizeText('  \n hello \n ')).toBe('hello');
    });
  });
});
