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

// Derived from the zod schemas so the types and the runtime validation of
// Gemini's output can never drift apart.
export type GapAnalysisResponse = z.infer<typeof gapAnalysisSchema>;
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
export type AnswerEvaluation = z.infer<typeof answerEvaluationSchema>;

export interface PersistedQuestion extends GeneratedQuestion {
  id: string;
}

export interface EvaluationResult extends AnswerEvaluation {
  questionId: string;
}

export interface AnswerEvaluationInput {
  question: string;
  answerText: string;
}

export interface QuestionResult extends PersistedQuestion {
  answerText: string | null;
  score: number | null;
  whatWentWell: string | null;
  improvements: string | null;
  sampleAnswer: string | null;
}

export interface SessionResults {
  status: SessionStatus;
  questions: QuestionResult[];
  overallScore: number;
}
