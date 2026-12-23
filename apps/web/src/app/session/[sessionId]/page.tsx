'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
  baseApi,
  useGenerateQuestionsMutation,
  useGetResultsQuery,
} from '@/lib/redux/services/apiSlice';
import { QuestionsByCategory } from '@/components/QuestionsByCategory';
import { Button } from '@/components/ui/button';

const GENERATION_POLL_MS = 3000;

type SessionProps = {
  params: Promise<{ sessionId: string }>;
};

const Session = ({ params }: SessionProps) => {
  const { sessionId } = use(params);
  const router = useRouter();

  const [generateQuestions, generateState] = useGenerateQuestionsMutation();
  const [shouldFallback, setShouldFallback] = useState(false);
  const hasTriggeredRef = useRef(false);

  const triggerGenerate = useCallback(() => {
    // A 409 means another request already claimed generation for this session
    // (a page refresh mid-generation, a revisit, or a second tab). Instead of
    // generating again, fall back to reading the session's state below.
    generateQuestions(sessionId)
      .unwrap()
      .catch((err) => {
        if (err && typeof err === 'object' && 'status' in err && err.status === 409) {
          setShouldFallback(true);
        }
      });
  }, [generateQuestions, sessionId]);

  useEffect(() => {
    if (!sessionId || hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;
    triggerGenerate();
  }, [sessionId, triggerGenerate]);

  // Read the cached status first so the query below can keep polling while
  // the other request is still GENERATING, and stop once it finishes.
  const { data: cachedFallback } = baseApi.endpoints.getResults.useQueryState(sessionId, {
    skip: !shouldFallback,
  });
  const fallbackState = useGetResultsQuery(sessionId, {
    skip: !shouldFallback,
    pollingInterval: cachedFallback?.status === 'GENERATING' ? GENERATION_POLL_MS : 0,
  });

  const fallbackStatus = fallbackState.data?.status;
  const isWaitingForOtherRequest = shouldFallback && fallbackStatus === 'GENERATING';
  // The other request failed and released its claim, so nothing is generating.
  const otherRequestFailed = shouldFallback && fallbackStatus === 'ANALYZING';

  const handleRetry = () => {
    if (shouldFallback && !otherRequestFailed) {
      fallbackState.refetch();
      return;
    }
    setShouldFallback(false);
    triggerGenerate();
  };

  const isLoading =
    generateState.isLoading ||
    (shouldFallback && fallbackState.isLoading) ||
    isWaitingForOtherRequest;
  const isSuccess = shouldFallback
    ? fallbackState.isSuccess && !isWaitingForOtherRequest && !otherRequestFailed
    : generateState.isSuccess;
  const hasError = shouldFallback
    ? fallbackState.isError || otherRequestFailed
    : generateState.isError;
  const questions = shouldFallback ? fallbackState.data?.questions : generateState.data;

  return (
    <main className="flex min-h-screen flex-col items-center gap-8 p-8">
      <h1 className="text-3xl text-center">Your interview questions</h1>

      {isLoading && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-sm">
            {shouldFallback && !isWaitingForOtherRequest
              ? 'Loading your questions...'
              : 'Analysing your documents and generating questions...'}
          </p>
        </div>
      )}

      {!isLoading && hasError && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-destructive">Something went wrong! Please try again.</p>
          <Button variant="outline" onClick={handleRetry}>
            Retry
          </Button>
        </div>
      )}

      {isSuccess && questions && questions.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No questions were generated for this session.
        </p>
      )}

      {isSuccess && questions && questions.length > 0 && (
        <>
          <QuestionsByCategory questions={questions} />
          <Button onClick={() => router.push(`/session/${sessionId}/interview`)}>
            Start Interview
          </Button>
        </>
      )}
    </main>
  );
};

export default Session;
