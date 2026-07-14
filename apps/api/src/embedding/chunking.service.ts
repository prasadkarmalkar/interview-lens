import { Injectable } from '@nestjs/common';

@Injectable()
export class ChunkingService {
  chunkString(input: string, chunkSize: number, overlap: number): string[] {
    const words = input.split(/\s+/).filter(Boolean);
    const chunks: string[] = [];
    let startIndex = 0;

    while (startIndex < words.length) {
      const endIndex = Math.min(startIndex + chunkSize, words.length);
      const chunk = words.slice(startIndex, endIndex).join(' ');
      chunks.push(chunk);

      // Move the start index forward by the chunk size minus the overlap
      startIndex += chunkSize - overlap;
    }

    return chunks;
  }
}
