import {
  QuestionCategory,
  QuestionDifficulty,
  SessionStatus,
} from 'src/generated/prisma/enums';

import type { z } from 'zod';
import type {
  answerEvaluationSchema,
  gapAnalysisSchema,
  generatedQuestionSchema,
} from './questions.schemas';

export { QuestionCategory, QuestionDifficulty, SessionStatus };

// The API contract (what the web app receives and sends) lives in the shared
// package. Re-exported here so the questions module imports from one place.
export type {
  Question,
  QuestionResult,
  SessionResults,
  SubmitAnswers,
} from '@interview-lens/shared';

// Internal to the API: shapes of Gemini's replies, derived from the zod
// schemas so the types and the runtime validation can never drift apart.
export type GapAnalysisResponse = z.infer<typeof gapAnalysisSchema>;
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
export type AnswerEvaluation = z.infer<typeof answerEvaluationSchema>;

export interface EvaluationResult extends AnswerEvaluation {
  questionId: string;
}

export interface AnswerEvaluationInput {
  question: string;
  answerText: string;
}
