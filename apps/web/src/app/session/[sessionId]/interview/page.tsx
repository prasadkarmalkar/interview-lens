'use client'

import { useRouter } from 'next/navigation';
import { useGetQuestionsQuery } from '@/lib/redux/services/apiSlice';
import {
  startInterview,
  answerQuestion,
  nextQuestion,
  previousQuestion,
  finishInterview,
  interviewStatus,
  selectInterviewStatus,
  selectCurrentQuestion,
  selectCurrentIndex,
  selectCurrentAnswer,
  selectQuestionCount,
  selectHasNextQuestion,
  selectProgressPercentage,
} from '@/lib/redux/services/interviewSlice';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import { CategoryBadge, DifficultyBadge } from '@/components/QuestionBadges';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { use, useEffect } from 'react';

type InterviewProps = {
  params: Promise<{ sessionId: string }>;
};

const Interview = ({ params }: InterviewProps) => {
  const { sessionId } = use(params);
  const router = useRouter();
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectInterviewStatus);

  const {data, isLoading, isError} = useGetQuestionsQuery(sessionId);

  useEffect(() => {
    if (data && status !== interviewStatus.active) {
      // status is already 'active' when sessionStorage rehydrated it — only
      // dispatch when we actually need to load fresh questions in
      dispatch(startInterview(data));
    }
  }, [data, status, dispatch])

  const currentQuestion = useAppSelector(selectCurrentQuestion);
  const currentIndex = useAppSelector(selectCurrentIndex);
  const currentAnswer = useAppSelector(selectCurrentAnswer);
  const questionCount = useAppSelector(selectQuestionCount);
  const hasNextQuestion = useAppSelector(selectHasNextQuestion);
  const progress = useAppSelector(selectProgressPercentage);

  const handleNext = () => {
    if (hasNextQuestion) {
      dispatch(nextQuestion());
      return;
    }
    dispatch(finishInterview());
    router.push(`/session/${sessionId}/results`);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <h1 className="text-3xl text-center">Interview mode coming soon</h1>

      {currentQuestion && (
        <div className="flex w-full max-w-2xl flex-col gap-4">
          <Progress value={progress} />
          <p className="text-sm text-muted-foreground">
            Question {currentIndex + 1} of {questionCount}
          </p>
          <div className="flex items-center gap-2">
            <CategoryBadge category={currentQuestion.category} />
            <DifficultyBadge difficulty={currentQuestion.difficulty} />
          </div>
          <p className="text-base">{currentQuestion.question}</p>
          <Textarea
            value={currentAnswer}
            onChange={(e) =>
              dispatch(answerQuestion({ index: currentIndex, answer: e.target.value }))
            }
            placeholder="Type your answer here..."
            rows={6}
            className="field-sizing-fixed"
          />
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => dispatch(previousQuestion())}
            >
              Previous
            </Button>
            <Button onClick={handleNext} disabled={!currentAnswer?.trim()}>
              {hasNextQuestion ? 'Next' : 'Finish Interview'}
            </Button>
          </div>
        </div>
      )}
    </main>
  );
};

export default Interview;
