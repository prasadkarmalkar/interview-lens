import { ApiError } from '@google/genai';
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { GeminiService } from './gemini.service';

// Replace the real Gemini client with a fake, so no test ever calls Google.
// `jest.mock` runs before the imports above, so the fake has to forward to
// `mockGenerateContent` lazily (inside an arrow function), not grab it directly.
const mockGenerateContent = jest.fn();
jest.mock('@google/genai', () => ({
  ...jest.requireActual<object>('@google/genai'),
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateContent: (...args: unknown[]) =>
        mockGenerateContent(...args) as unknown,
    },
  })),
}));

// A stand-in for ConfigService that only knows the keys we give it.
function fakeConfig(values: Record<string, string | undefined>) {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

function createService(values: Record<string, string | undefined> = {}) {
  return new GeminiService(
    fakeConfig({
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'main-model',
      GEMINI_FALLBACK_MODEL: 'fallback-model',
      ...values,
    }),
  );
}

function apiError(status: number, message = `HTTP ${status}`) {
  return new ApiError({ status, message });
}

// The body Gemini sends with a 429: it says how long to wait.
function rateLimitError(retryDelay: string) {
  return apiError(
    429,
    JSON.stringify({
      error: {
        details: [
          {
            '@type': 'type.googleapis.com/google.rpc.RetryInfo',
            retryDelay,
          },
        ],
      },
    }),
  );
}

// Which model each call to Gemini used, in order.
function modelsCalled(): string[] {
  return mockGenerateContent.mock.calls.map(
    ([request]: [{ model: string }]) => request.model,
  );
}

describe('GeminiService', () => {
  beforeEach(() => {
    mockGenerateContent.mockReset();

    // The retries wait 1s, 2s... Fake timers let the tests skip the waiting.
    jest.useFakeTimers();

    // The service logs every retry. Silence it to keep the test output clean.
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('generate', () => {
    it('returns the text from the main model', async () => {
      mockGenerateContent.mockResolvedValue({ text: 'hello' });

      await expect(createService().generate('prompt')).resolves.toBe('hello');
      expect(modelsCalled()).toEqual(['main-model']);
    });

    it('uses gemini-3.5-flash-lite when no model is configured', async () => {
      mockGenerateContent.mockResolvedValue({ text: 'hello' });
      const service = createService({
        GEMINI_MODEL: undefined,
        GEMINI_FALLBACK_MODEL: undefined,
      });

      await service.generate('prompt');

      expect(modelsCalled()).toEqual(['gemini-3.5-flash-lite']);
    });

    it('retries a 503 and returns the answer when the retry works', async () => {
      mockGenerateContent
        .mockRejectedValueOnce(apiError(503))
        .mockResolvedValueOnce({ text: 'second time lucky' });

      const promise = createService().generate('prompt');
      await jest.runAllTimersAsync(); // skip the backoff wait

      await expect(promise).resolves.toBe('second time lucky');
      expect(modelsCalled()).toEqual(['main-model', 'main-model']);
    });

    it('waits as long as a 429 asks before retrying', async () => {
      mockGenerateContent
        .mockRejectedValueOnce(rateLimitError('2s'))
        .mockResolvedValueOnce({ text: 'ok' });

      const promise = createService().generate('prompt');

      await jest.advanceTimersByTimeAsync(1999);
      expect(mockGenerateContent).toHaveBeenCalledTimes(1); // still waiting

      await jest.advanceTimersByTimeAsync(1);
      await expect(promise).resolves.toBe('ok');
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    });

    it('switches to the fallback model when the main one keeps failing', async () => {
      mockGenerateContent
        .mockRejectedValueOnce(apiError(503))
        .mockRejectedValueOnce(apiError(503))
        .mockRejectedValueOnce(apiError(503))
        .mockResolvedValueOnce({ text: 'from fallback' });

      const promise = createService().generate('prompt');
      await jest.runAllTimersAsync();

      await expect(promise).resolves.toBe('from fallback');
      // 1 try + 2 retries on the main model, then the fallback.
      expect(modelsCalled()).toEqual([
        'main-model',
        'main-model',
        'main-model',
        'fallback-model',
      ]);
    });

    it('skips straight to the fallback when a 429 asks for a long wait', async () => {
      // A long retryDelay usually means the daily quota is used up.
      mockGenerateContent
        .mockRejectedValueOnce(rateLimitError('60s'))
        .mockResolvedValueOnce({ text: 'from fallback' });

      const promise = createService().generate('prompt');
      await jest.runAllTimersAsync();

      await expect(promise).resolves.toBe('from fallback');
      expect(modelsCalled()).toEqual(['main-model', 'fallback-model']);
    });

    it('fails straight away on errors a retry cannot fix', async () => {
      mockGenerateContent.mockRejectedValue(apiError(400));

      await expect(createService().generate('prompt')).rejects.toThrow(
        InternalServerErrorException,
      );
      // No retry and no fallback: a bad request stays bad.
      expect(modelsCalled()).toEqual(['main-model']);
    });

    it('gives a "busy" error when every model fails', async () => {
      mockGenerateContent.mockRejectedValue(apiError(503));

      const promise = createService().generate('prompt');
      // Attach the expectation before running the timers, so the rejection
      // is never "unhandled" while the timers run.
      const assertion = expect(promise).rejects.toThrow(
        'The AI service is busy right now. Please try again in a minute.',
      );
      await jest.runAllTimersAsync();
      await assertion;

      expect(mockGenerateContent).toHaveBeenCalledTimes(6); // 3 per model
    });

    it('only tries the main model when no fallback is set', async () => {
      mockGenerateContent.mockRejectedValue(apiError(503));
      const service = createService({ GEMINI_FALLBACK_MODEL: undefined });

      const promise = service.generate('prompt');
      const assertion = expect(promise).rejects.toThrow(
        InternalServerErrorException,
      );
      await jest.runAllTimersAsync();
      await assertion;

      expect(modelsCalled()).toEqual([
        'main-model',
        'main-model',
        'main-model',
      ]);
    });
  });

  describe('generateJson', () => {
    const schema = z.object({ score: z.number().int().max(10) });

    it('returns the parsed reply when it matches the schema', async () => {
      mockGenerateContent.mockResolvedValue({ text: '{"score": 7}' });

      await expect(
        createService().generateJson('prompt', schema, 'test'),
      ).resolves.toEqual({ score: 7 });
    });

    it('asks Gemini for JSON in the shape of the schema', async () => {
      mockGenerateContent.mockResolvedValue({ text: '{"score": 7}' });

      await createService().generateJson('prompt', schema, 'test');

      const [request] = mockGenerateContent.mock.calls[0] as [
        { config: { responseMimeType: string; responseJsonSchema: object } },
      ];
      expect(request.config.responseMimeType).toBe('application/json');
      expect(request.config.responseJsonSchema).toMatchObject({
        type: 'object',
        properties: { score: { type: 'integer' } },
      });
      // $schema is removed before sending (see the comment in the service).
      expect(request.config.responseJsonSchema).not.toHaveProperty('$schema');
    });

    it('rejects a reply that is not valid JSON', async () => {
      mockGenerateContent.mockResolvedValue({ text: 'Sure! Here you go:' });

      await expect(
        createService().generateJson('prompt', schema, 'test'),
      ).rejects.toThrow(
        'The AI returned an invalid response for test. Please try again.',
      );
    });

    it('rejects JSON that breaks the schema', async () => {
      mockGenerateContent.mockResolvedValue({ text: '{"score": 12}' });

      await expect(
        createService().generateJson('prompt', schema, 'test'),
      ).rejects.toThrow(
        'The AI returned an unexpected response for test. Please try again.',
      );
    });
  });
});
