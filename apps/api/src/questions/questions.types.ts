export interface GapAnalysisResponse {
  requiredSkills: string[];
  candidateStrengths: string[];
  skillGaps: string[];
}

export enum QuestionCategory {
  TECHNICAL = 'TECHNICAL',
  BEHAVIORAL = 'BEHAVIORAL',
  ROLE_SPECIFIC = 'ROLE_SPECIFIC',
}

export enum QuestionDifficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export interface GeneratedQuestion {
  question: string;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
}
