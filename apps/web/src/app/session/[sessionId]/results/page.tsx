'use client';

import { use, useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { useSubmitAnswersMutation } from '@/lib/redux/services/apiSlice';
import { useAppSelector } from '@/lib/redux/hooks';
import { selectAnswersPayload } from '@/lib/redux/services/interviewSlice';

type ResultsProps = {
  params: Promise<{ sessionId: string }>;
};

const Results = ({ params }: ResultsProps) => {
  const { sessionId } = use(params);
  const answers = useAppSelector(selectAnswersPayload);

  const [submitAnswers, { isLoading, isError, isSuccess }] = useSubmitAnswersMutation();
  const hasSubmittedRef = useRef(false);

  useEffect(() => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    // Read once at mount time — the answers payload is only needed for this
    // single submission, not re-derived on every store update.
    submitAnswers({ sessionId, answers });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, submitAnswers]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      {isLoading && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-sm">Submitting your answers...</p>
        </div>
      )}

      {isError && (
        <p className="text-sm text-destructive">Something went wrong! Please try again.</p>
      )}

      {isSuccess && (
        <p className="text-sm text-muted-foreground">Answers submitted.</p>
      )}
    </main>
  );
};

export default Results;
