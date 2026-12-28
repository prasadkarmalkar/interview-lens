import { z } from 'zod';
import {
  QuestionCategory,
  QuestionDifficulty,
} from 'src/generated/prisma/enums';
import {
  GENERATED_QUESTIONS_MAX,
  GENERATED_QUESTIONS_MIN,
} from './questions.constants';

// Each schema does two jobs (see GeminiService.generateJson):
// 1. It is sent to Gemini as a JSON Schema, so structured output generates
//    this shape. The .describe() texts go along and guide the model, which is
//    why the prompts no longer contain example JSON.
// 2. It validates the reply at runtime, because the model can still break the
//    rules (wrong count, a score of 12, an unknown category).

const nonEmptyText = z.string().trim().min(1);

export const gapAnalysisSchema = z.object({
  requiredSkills: z
    .array(nonEmptyText)
    .min(1)
    .describe('Skills the job description asks for'),
  // Empty is valid: a candidate may have no listed strengths or no gaps.
  candidateStrengths: z
    .array(nonEmptyText)
    .describe('Strengths shown in the resume that match the job'),
  skillGaps: z
    .array(nonEmptyText)
    .describe('Required skills that are missing or weak in the resume'),
});

export const generatedQuestionSchema = z.object({
  question: nonEmptyText.describe('The interview question'),
  category: z.enum(QuestionCategory),
  difficulty: z.enum(QuestionDifficulty),
});

export const generatedQuestionsSchema = z
  .array(generatedQuestionSchema)
  .min(GENERATED_QUESTIONS_MIN)
  .max(GENERATED_QUESTIONS_MAX);

export const answerEvaluationSchema = z.object({
  score: z
    .number()
    .int()
    .min(0)
    .max(10)
    .describe('Score for the answer, from 0 (no answer) to 10 (ideal)'),
  whatWentWell: nonEmptyText.describe('What the answer did well'),
  improvements: nonEmptyText.describe('How the answer could be improved'),
  sampleAnswer: nonEmptyText.describe('An ideal answer to the question'),
});

// The expected length depends on how many answers are sent, so the array
// schema is built per call: one evaluation per answer, in the same order.
export const answerEvaluationsSchema = (count: number) =>
  z.array(answerEvaluationSchema).length(count);
