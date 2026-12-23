import type { Question } from "./question";

export type SessionStatus =
  | "UPLOADING"
  | "ANALYZING"
  | "GENERATING"
  | "READY"
  | "INTERVIEWING"
  | "EVALUATING"
  | "COMPLETED";

export type QuestionResult = Question & {
  answerText: string | null;
  score: number | null;
  whatWentWell: string | null;
  improvements: string | null;
  sampleAnswer: string | null;
};

export type SessionResults = {
  status: SessionStatus;
  questions: QuestionResult[];
  overallScore: number;
};
