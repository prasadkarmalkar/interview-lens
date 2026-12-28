import { ApiError, GenerateContentConfig, GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

// Retries per model, on top of the first attempt.
const MAX_RETRIES_PER_MODEL = 2;
// Exponential backoff for 5xx errors: 1s, 2s, 4s... plus up to 1s of jitter.
const BASE_BACKOFF_MS = 1000;
const MAX_JITTER_MS = 1000;
// Used when a 429 doesn't say how long to wait.
const DEFAULT_RETRY_DELAY_MS = 5000;
// If a 429 asks us to wait longer than this (e.g. the daily quota is used up),
// don't wait: move on to the fallback model, which has its own quota.
const MAX_RATE_LIMIT_WAIT_MS = 20000;

// 429 = rate limited, 500/503/504 = Google-side errors such as
// "model overloaded". Anything else (400 bad request, 403 bad key,
// 404 unknown model) won't fix itself, so it fails straight away.
const RETRYABLE_STATUSES = new Set([429, 500, 503, 504]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly ai: GoogleGenAI;
  // Tried in order: the main model, then the fallback if one is set.
  private readonly models: string[];

  constructor(private readonly configService: ConfigService) {
    this.ai = new GoogleGenAI({
      vertexai: false,
      apiKey: this.configService.get<string>('GEMINI_API_KEY'),
    });

    const model =
      this.configService.get<string>('GEMINI_MODEL')?.trim() || DEFAULT_MODEL;
    const fallback = this.configService
      .get<string>('GEMINI_FALLBACK_MODEL')
      ?.trim();
    this.models = fallback && fallback !== model ? [model, fallback] : [model];
    this.logger.log(`Using Gemini models: ${this.models.join(' -> ')}`);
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

  /**
   * Send a prompt to Gemini and return the text reply.
   *
   * Each model gets up to MAX_RETRIES_PER_MODEL retries on temporary errors
   * (429/5xx). If the main model still fails, the fallback model is tried.
   */
  async generate(
    prompt: string,
    config?: GenerateContentConfig,
  ): Promise<string> {
    let lastError: unknown;

    for (const model of this.models) {
      for (let attempt = 0; ; attempt++) {
        try {
          const response = await this.ai.models.generateContent({
            model,
            contents: prompt,
            config,
          });
          return response.text ?? '';
        } catch (error) {
          lastError = error;

          if (!this.isRetryable(error)) {
            this.logger.error(`Gemini ${model} failed`, error);
            throw new InternalServerErrorException('Error generating content');
          }

          const delayMs = this.retryDelayMs(error, attempt);
          if (
            attempt >= MAX_RETRIES_PER_MODEL ||
            delayMs > MAX_RATE_LIMIT_WAIT_MS
          ) {
            this.logger.warn(
              `Gemini ${model} unavailable (${error.status}), giving up on this model`,
            );
            break; // next model, if any
          }

          this.logger.warn(
            `Gemini ${model} returned ${error.status}, retrying in ${delayMs}ms (retry ${attempt + 1}/${MAX_RETRIES_PER_MODEL})`,
          );
          await sleep(delayMs);
        }
      }
    }

    this.logger.error('All Gemini models failed', lastError);
    throw new InternalServerErrorException(
      'The AI service is busy right now. Please try again in a minute.',
    );
  }

  private isRetryable(error: unknown): error is ApiError {
    return error instanceof ApiError && RETRYABLE_STATUSES.has(error.status);
  }

  private retryDelayMs(error: ApiError, attempt: number): number {
    if (error.status === 429) {
      // Gemini says how long to wait; respect it.
      return this.parseRetryDelayMs(error.message);
    }
    const backoff = BASE_BACKOFF_MS * 2 ** attempt;
    return backoff + Math.floor(Math.random() * MAX_JITTER_MS);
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
