import type { Question } from "./question";

export type QuestionResult = Question & {
  answerText: string | null;
  score: number | null;
  whatWentWell: string | null;
  improvements: string | null;
  sampleAnswer: string | null;
};

export type SessionResults = {
  questions: QuestionResult[];
  overallScore: number;
};
