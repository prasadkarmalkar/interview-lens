import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Question, QuestionCategory, QuestionDifficulty } from '@/types/question';

const CATEGORY_ORDER: QuestionCategory[] = ['TECHNICAL', 'BEHAVIORAL', 'ROLE_SPECIFIC'];

const categoryLabels: Record<QuestionCategory, string> = {
  TECHNICAL: 'Technical',
  BEHAVIORAL: 'Behavioral',
  ROLE_SPECIFIC: 'Role-specific',
};

const difficultyStyles: Record<QuestionDifficulty, string> = {
  EASY: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
  MEDIUM: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300',
  HARD: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const DifficultyBadge = ({ difficulty }: { difficulty: QuestionDifficulty }) => (
  <span
    className={cn(
      'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
      difficultyStyles[difficulty],
    )}
  >
    {difficulty.toLowerCase()}
  </span>
);

const groupByCategory = (questions: Question[]) =>
  questions.reduce<Partial<Record<QuestionCategory, Question[]>>>((groups, question) => {
    (groups[question.category] ??= []).push(question);
    return groups;
  }, {});

type QuestionsByCategoryProps = {
  questions: Question[];
};

export const QuestionsByCategory = ({ questions }: QuestionsByCategoryProps) => {
  const grouped = groupByCategory(questions);

  return (
    <div className="flex w-full max-w-2xl flex-col gap-8">
      {CATEGORY_ORDER.filter((category) => grouped[category]?.length).map((category) => (
        <section key={category}>
          <h2 className="mb-3 text-lg font-medium">{categoryLabels[category]}</h2>
          <Card size="sm" className="rounded-2xl">
            <CardContent>
              <ol className="flex flex-col gap-4">
                {grouped[category]!.map((question, index) => (
                  <li key={`${question.question}-${index}`} className="flex items-start gap-3">
                    <span className="text-sm text-muted-foreground">{index + 1}.</span>
                    <span className="flex-1 text-sm">{question.question}</span>
                    <DifficultyBadge difficulty={question.difficulty} />
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </section>
      ))}
    </div>
  );
};
