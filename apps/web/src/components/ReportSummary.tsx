import { Card, CardContent } from '@/components/ui/card';
import { categoryLabels } from '@/components/QuestionBadges';
import { CATEGORY_ORDER, groupQuestionsByCategory } from '@/lib/groupQuestionsByCategory';
import { cn } from '@/lib/utils';
import type { QuestionResult } from '@interview-lens/shared';

const getScoreColor = (score: number) => {
  if (score >= 8) return 'text-green-600 dark:text-green-400';
  if (score >= 6) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-600 dark:text-red-400';
};

const average = (scores: number[]) =>
  Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10;

type ReportSummaryProps = {
  questions: QuestionResult[];
  overallScore: number;
};

export const ReportSummary = ({ questions, overallScore }: ReportSummaryProps) => {
  const evaluatedQuestions = questions.filter(
    (question): question is QuestionResult & { score: number } => question.score !== null,
  );

  const grouped = groupQuestionsByCategory(evaluatedQuestions);
  const categoryAverages = CATEGORY_ORDER.filter((category) => grouped[category]?.length).map(
    (category) => ({
      category,
      average: average(grouped[category]!.map((question) => question.score)),
      count: grouped[category]!.length,
    }),
  );

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-8">
      <div className="flex flex-col items-center gap-2">
        <span className={cn('text-7xl font-bold', getScoreColor(overallScore))}>
          {overallScore}
          <span className="text-3xl text-muted-foreground">/10</span>
        </span>
        <p className="text-sm text-muted-foreground">
          {evaluatedQuestions.length} question{evaluatedQuestions.length === 1 ? '' : 's'} evaluated
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
        {categoryAverages.map(({ category, average, count }) => (
          <Card key={category} size="sm" className="rounded-2xl">
            <CardContent className="flex flex-col items-center gap-1 text-center">
              <span className="text-sm text-muted-foreground">{categoryLabels[category]}</span>
              <span className={cn('text-2xl font-semibold', getScoreColor(average))}>
                {average}/10
              </span>
              <span className="text-xs text-muted-foreground">
                {count} question{count === 1 ? '' : 's'}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
