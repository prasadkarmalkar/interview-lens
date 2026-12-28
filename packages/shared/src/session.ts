import { z } from 'zod';
import {
  questionCategorySchema,
  questionDifficultySchema,
  sessionStatusSchema,
} from './enums';

// Response of POST /sessions/:id/generate-questions and
// GET /sessions/:id/questions.
export const questionSchema = z.object({
  id: z.string(),
  question: z.string(),
  category: questionCategorySchema,
  difficulty: questionDifficultySchema,
});
export type Question = z.infer<typeof questionSchema>;

// Body of PATCH /sessions/:id/answers. An empty answerText is allowed: it
// means the question was skipped, and it is left out of the evaluation.
export const submitAnswersSchema = z.array(
  z.object({
    questionId: z.string().min(1),
    answerText: z.string(),
  }),
);
export type SubmitAnswers = z.infer<typeof submitAnswersSchema>;

// Response of GET /sessions/:id/results. The answer and feedback fields are
// null until the question has been answered and evaluated.
export const questionResultSchema = questionSchema.extend({
  answerText: z.string().nullable(),
  score: z.number().nullable(),
  whatWentWell: z.string().nullable(),
  improvements: z.string().nullable(),
  sampleAnswer: z.string().nullable(),
});
export type QuestionResult = z.infer<typeof questionResultSchema>;

export const sessionResultsSchema = z.object({
  status: sessionStatusSchema,
  questions: z.array(questionResultSchema),
  overallScore: z.number(),
});
export type SessionResults = z.infer<typeof sessionResultsSchema>;
