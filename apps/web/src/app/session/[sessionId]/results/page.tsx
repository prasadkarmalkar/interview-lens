'use client';

import { use, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
  useSubmitAnswersMutation,
  useEvaluateAnswersMutation,
} from '@/lib/redux/services/apiSlice';
import { useAppSelector } from '@/lib/redux/hooks';
import { selectAnswersPayload } from '@/lib/redux/services/interviewSlice';

type ResultsProps = {
  params: Promise<{ sessionId: string }>;
};

const Results = ({ params }: ResultsProps) => {
  const { sessionId } = use(params);
  const router = useRouter();
  const answers = useAppSelector(selectAnswersPayload);

  const [submitAnswers, submitState] = useSubmitAnswersMutation();
  const [evaluateAnswers, evaluateState] = useEvaluateAnswersMutation();

  const hasSubmittedRef = useRef(false);
  const hasEvaluatedRef = useRef(false);
  const hasRedirectedRef = useRef(false);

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

  useEffect(() => {
    if (!evaluateState.isSuccess || hasRedirectedRef.current) return;
    hasRedirectedRef.current = true;
    router.push(`/session/${sessionId}/report`);
  }, [evaluateState.isSuccess, sessionId, router]);

  const hasError = submitState.isError || evaluateState.isError;

  const loadingMessage = submitState.isSuccess
    ? 'Evaluating your answers... this takes about a minute'
    : 'Submitting your answers...';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      {!hasError && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-sm">{loadingMessage}</p>
        </div>
      )}

      {hasError && (
        <p className="text-sm text-destructive">Something went wrong! Please try again.</p>
      )}
    </main>
  );
};

export default Results;
