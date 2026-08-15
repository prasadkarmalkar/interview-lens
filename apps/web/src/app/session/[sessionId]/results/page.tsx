'use client';

import { use, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import {
  useSubmitAnswersMutation,
  useEvaluateAnswersMutation,
  useGetResultsQuery,
} from '@/lib/redux/services/apiSlice';
import { useAppSelector } from '@/lib/redux/hooks';
import { selectAnswersPayload } from '@/lib/redux/services/interviewSlice';
import { Button } from '@/components/ui/button';

type ResultsProps = {
  params: Promise<{ sessionId: string }>;
};

const Results = ({ params }: ResultsProps) => {
  const { sessionId } = use(params);
  const answers = useAppSelector(selectAnswersPayload);

  const [submitAnswers, submitState] = useSubmitAnswersMutation();
  const [evaluateAnswers, evaluateState] = useEvaluateAnswersMutation();
  const resultsState = useGetResultsQuery(sessionId, {
    skip: !evaluateState.isSuccess,
  });

  const hasSubmittedRef = useRef(false);
  const hasEvaluatedRef = useRef(false);

  useEffect(() => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    // Read once at mount time — the answers payload is only needed for this
    // single submission, not re-derived on every store update.
    submitAnswers({ sessionId, answers });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, submitAnswers]);

  useEffect(() => {
    if (!submitState.isSuccess || hasEvaluatedRef.current) return;
    hasEvaluatedRef.current = true;
    evaluateAnswers(sessionId);
  }, [submitState.isSuccess, sessionId, evaluateAnswers]);

  const hasError =
    submitState.isError || evaluateState.isError || resultsState.isError;

  let stage: 'submitting' | 'evaluating' | 'loading-results' | 'done' = 'submitting';
  if (resultsState.isSuccess) {
    stage = 'done';
  } else if (evaluateState.isSuccess) {
    stage = 'loading-results';
  } else if (submitState.isSuccess) {
    stage = 'evaluating';
  }

  const loadingMessage =
    stage === 'evaluating'
      ? 'Evaluating your answers... this takes about a minute'
      : stage === 'loading-results'
        ? 'Loading your results...'
        : 'Submitting your answers...';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      {!hasError && stage !== 'done' && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-sm">{loadingMessage}</p>
        </div>
      )}

      {hasError && (
        <p className="text-sm text-destructive">Something went wrong! Please try again.</p>
      )}

      {!hasError && stage === 'done' && resultsState.data && (
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-base">
            Evaluation complete! Your overall score: {resultsState.data.overallScore}/10.
          </p>
          <Button asChild>
            <Link href={`/session/${sessionId}/report-card`}>View your report card →</Link>
          </Button>
        </div>
      )}
    </main>
  );
};

export default Results;
