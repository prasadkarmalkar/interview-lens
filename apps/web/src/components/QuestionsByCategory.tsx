import { Card, CardContent } from '@/components/ui/card';
import { categoryLabels, DifficultyBadge } from '@/components/QuestionBadges';
import type { Question, QuestionCategory } from '@/types/question';

const CATEGORY_ORDER: QuestionCategory[] = ['TECHNICAL', 'BEHAVIORAL', 'ROLE_SPECIFIC'];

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
