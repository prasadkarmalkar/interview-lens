import { ApiError, GoogleGenAI } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 5000;

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private ai: GoogleGenAI;
  constructor(private readonly configService: ConfigService) {
    this.ai = new GoogleGenAI({
      vertexai: false,
      apiKey: this.configService.get<string>('GEMINI_API_KEY'),
    });
  }

  async generate(prompt: string): Promise<string> {
    let attempt = 0;

    for (;;) {
      try {
        const response = await this.ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        return response.text ?? '';
      } catch (error) {
        const isRateLimited = error instanceof ApiError && error.status === 429;

        if (isRateLimited && attempt < MAX_RETRIES) {
          const delayMs = this.parseRetryDelayMs(error.message);
          this.logger.warn(
            `Gemini rate limited (429), retrying in ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          attempt += 1;
          continue;
        }

        this.logger.error('Error generating content', error);
        throw new InternalServerErrorException(`Error generating content`);
      }
    }
  }

  private parseRetryDelayMs(rawMessage: string): number {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: { details?: { '@type'?: string; retryDelay?: string }[] };
      };
      const retryInfo = parsed.error?.details?.find(
        (detail) =>
          detail['@type'] === 'type.googleapis.com/google.rpc.RetryInfo',
      );
      const retryDelay = retryInfo?.retryDelay;
      if (retryDelay) {
        const seconds = parseFloat(retryDelay.replace(/s$/, ''));
        if (!Number.isNaN(seconds)) {
          return seconds * 1000;
        }
      }
    } catch {
      // fall through to default
    }
    return DEFAULT_RETRY_DELAY_MS;
  }
}
