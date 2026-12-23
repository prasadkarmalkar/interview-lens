import {
  QuestionCategory,
  QuestionDifficulty,
  SessionStatus,
} from 'src/generated/prisma/enums';

export { QuestionCategory, QuestionDifficulty, SessionStatus };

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
