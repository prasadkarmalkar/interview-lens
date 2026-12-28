import { Card, CardContent } from '@/components/ui/card';
import { categoryLabels, DifficultyBadge } from '@/components/QuestionBadges';
import { CATEGORY_ORDER, groupQuestionsByCategory } from '@/lib/groupQuestionsByCategory';
import type { Question } from '@interview-lens/shared';

type QuestionsByCategoryProps = {
  questions: Question[];
};

export const QuestionsByCategory = ({ questions }: QuestionsByCategoryProps) => {
  const grouped = groupQuestionsByCategory(questions);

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
