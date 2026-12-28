import { ApiError, GenerateContentConfig, GoogleGenAI } from '@google/genai';
import { z } from 'zod';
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

  /**
   * Ask Gemini for JSON that matches `schema`, and validate the reply.
   *
   * The schema is used twice:
   * 1. Converted to JSON Schema and sent as `responseJsonSchema`, so Gemini's
   *    structured output mode generates JSON of that shape (no code fences).
   * 2. Used with zod to validate the parsed reply, because the model can
   *    still return values the schema forbids (e.g. a score of 12).
   *
   * `label` names the call in logs and error messages, e.g. "gap analysis".
   */
  async generateJson<T>(
    prompt: string,
    schema: z.ZodType<T>,
    label: string,
  ): Promise<T> {
    // `$schema` isn't in Gemini's documented list of supported keywords.
    // It's accepted today, but drop it to stay within the documented subset.
    const jsonSchema = z.toJSONSchema(schema);
    delete jsonSchema.$schema;

    const raw = await this.generate(prompt, {
      responseMimeType: 'application/json',
      responseJsonSchema: jsonSchema,
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.logger.error(`Gemini returned invalid JSON for ${label}: ${raw}`);
      throw new InternalServerErrorException(
        `The AI returned an invalid response for ${label}. Please try again.`,
      );
    }

    const result = schema.safeParse(parsed);
    if (!result.success) {
      // Log the details on the server; never send raw model output to clients.
      this.logger.error(
        `Gemini response failed validation for ${label}: ${z.prettifyError(result.error)}\nRaw: ${raw}`,
      );
      throw new InternalServerErrorException(
        `The AI returned an unexpected response for ${label}. Please try again.`,
      );
    }

    return result.data;
  }

  async generate(
    prompt: string,
    config?: GenerateContentConfig,
  ): Promise<string> {
    let attempt = 0;

    for (;;) {
      try {
        const response = await this.ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config,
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
