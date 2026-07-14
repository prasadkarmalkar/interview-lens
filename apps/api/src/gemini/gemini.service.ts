import { GoogleGenAI } from '@google/genai';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GeminiService {
  private ai: GoogleGenAI;
  constructor(private readonly configService: ConfigService) {
    this.ai = new GoogleGenAI({
      vertexai: false,
      apiKey: this.configService.get<string>('GEMINI_API_KEY'),
    });
  }
  async generate(prompt: string): Promise<string> {
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      return response.text ?? '';
    } catch {
      throw new InternalServerErrorException(`Error generating content`);
    }
  }
}
