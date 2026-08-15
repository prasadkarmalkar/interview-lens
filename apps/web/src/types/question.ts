export type QuestionCategory = "TECHNICAL" | "BEHAVIORAL" | "ROLE_SPECIFIC";
export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD";

export type Question = {
  id: string;
  question: string;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
};
