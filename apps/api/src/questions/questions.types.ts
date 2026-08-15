import {
  QuestionCategory,
  QuestionDifficulty,
} from 'src/generated/prisma/enums';

export { QuestionCategory, QuestionDifficulty };

export interface GapAnalysisResponse {
  requiredSkills: string[];
  candidateStrengths: string[];
  skillGaps: string[];
}

export interface GeneratedQuestion {
  question: string;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
}

export interface PersistedQuestion extends GeneratedQuestion {
  id: string;
}
