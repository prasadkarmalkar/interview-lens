import { cn } from '@/lib/utils';
import type { QuestionCategory, QuestionDifficulty } from '@interview-lens/shared';

export const categoryLabels: Record<QuestionCategory, string> = {
  TECHNICAL: 'Technical',
  BEHAVIORAL: 'Behavioral',
  ROLE_SPECIFIC: 'Role-specific',
};

const categoryStyles: Record<QuestionCategory, string> = {
  TECHNICAL: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  BEHAVIORAL: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  ROLE_SPECIFIC: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
};

const difficultyStyles: Record<QuestionDifficulty, string> = {
  EASY: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
  MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  HARD: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const Badge = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize', className)}>
    {children}
  </span>
);

export const CategoryBadge = ({ category }: { category: QuestionCategory }) => (
  <Badge className={categoryStyles[category]}>{categoryLabels[category]}</Badge>
);

export const DifficultyBadge = ({ difficulty }: { difficulty: QuestionDifficulty }) => (
  <Badge className={difficultyStyles[difficulty]}>{difficulty.toLowerCase()}</Badge>
);

const getScoreBadgeStyle = (score: number) => {
  if (score >= 8) return 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300';
  if (score >= 5) return 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
  return 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300';
};

export const ScoreBadge = ({ score }: { score: number }) => (
  <Badge className={cn('normal-case', getScoreBadgeStyle(score))}>{score}/10</Badge>
);
