export type QuestionCategory = "TECHNICAL" | "BEHAVIORAL" | "ROLE_SPECIFIC";
export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD";

export type Question = {
  question: string;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
};
