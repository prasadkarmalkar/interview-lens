import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PDFParse } from 'pdf-parse';

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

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
    let parser: PDFParse | undefined;
    let text: string;

    try {
      parser = new PDFParse({ data: new Uint8Array(buffer) });
      const data = await parser.getText();
      text = data.text.trim();
    } catch (error) {
      this.logger.warn(`Could not parse PDF: ${String(error)}`);
      throw new BadRequestException(
        'Failed to parse PDF. Please try a different file.',
      );
    } finally {
      // Free the parser's resources whether parsing worked or not.
      await parser?.destroy();
    }

    if (text.length < 50) {
      throw new BadRequestException(
        'Could not extract readable text from the PDF. ' +
          'Make sure it is not a scanned image PDF.',
      );
    }

    return text;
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
