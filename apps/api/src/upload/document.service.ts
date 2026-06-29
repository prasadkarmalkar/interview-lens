import { BadRequestException, Injectable } from '@nestjs/common';
import { PDFParse } from 'pdf-parse';

@Injectable()
export class DocumentService {
  async extractText(file: Express.Multer.File): Promise<string> {
    if (file.mimetype === 'application/pdf') {
      return this.extractFromPdf(file.buffer);
    }

    if (file.mimetype === 'text/plain') {
      return file.buffer.toString('utf-8');
    }

    throw new BadRequestException(`Unsupported file type: ${file.mimetype}`);
  }

  private async extractFromPdf(buffer: Buffer): Promise<string> {
    try {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      const data = await parser.getText();
      const text = data.text.trim();
      if (!text || text.length < 50) {
        throw new BadRequestException(
          'Could not extract readable text from the PDF. ' +
            'Make sure it is not a scanned image PDF.',
        );
      }
      await parser.destroy(); // Clean up the parser instance to free resources

      return text;
    } catch (error) {
      console.log('Error extracting text from PDF:', error);
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        'Failed to parse PDF. Please try a different file.',
      );
    }
  }

  sanitizeText(text: string): string {
    return text
      .replace(/\r\n/g, '\n') // normalise line endings
      .replace(/\r/g, '\n')
      .replace(/\t/g, ' ') // tabs to spaces
      .replace(/[ ]{3,}/g, '  ') // collapse excessive spaces
      .replace(/\n{4,}/g, '\n\n\n') // collapse excessive blank lines
      .trim();
  }
}
