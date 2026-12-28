import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { categoryLabels, ScoreBadge } from '@/components/QuestionBadges';
import { CATEGORY_ORDER, groupQuestionsByCategory } from '@/lib/groupQuestionsByCategory';
import type { QuestionResult } from '@interview-lens/shared';

type QuestionAccordionProps = {
  questions: QuestionResult[];
};

export const QuestionAccordion = ({ questions }: QuestionAccordionProps) => {
  const evaluatedQuestions = questions.filter(
    (question): question is QuestionResult & { score: number } => question.score !== null,
  );
  const grouped = groupQuestionsByCategory(evaluatedQuestions);

  return (
    <div className="flex w-full flex-col gap-8">
      {CATEGORY_ORDER.filter((category) => grouped[category]?.length).map((category) => (
        <section key={category}>
          <h2 className="mb-3 text-lg font-medium">{categoryLabels[category]}</h2>
          <Accordion type="multiple">
            {grouped[category]!.map((question) => (
              <AccordionItem key={question.id} value={question.id}>
                <AccordionTrigger>
                  <span className="flex-1">{question.question}</span>
                  <ScoreBadge score={question.score} />
                </AccordionTrigger>
                <AccordionContent>
                  <div className="flex flex-col gap-3">
                    <p>
                      <span className="font-medium">Your answer:</span> {question.answerText}
                    </p>
                    <p>
                      <span className="font-medium">What went well ✓:</span>{' '}
                      {question.whatWentWell}
                    </p>
                    <p>
                      <span className="font-medium">To improve →:</span> {question.improvements}
                    </p>
                    <p>
                      <span className="font-medium">Sample answer:</span> {question.sampleAnswer}
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
  );
};
