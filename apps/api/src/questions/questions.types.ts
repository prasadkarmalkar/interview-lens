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

export interface AnswerEvaluation {
  score: number;
  whatWentWell: string;
  improvements: string;
  sampleAnswer: string;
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
  questions: QuestionResult[];
  overallScore: number;
}
