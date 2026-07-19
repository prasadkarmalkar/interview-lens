'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
  useGenerateQuestionsMutation,
  useGetQuestionsQuery,
} from '@/lib/redux/services/apiSlice';
import { QuestionsByCategory } from '@/components/QuestionsByCategory';
import { Button } from '@/components/ui/button';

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
    // A 409 here means questions already exist (page revisit, or Strict Mode's
    // dev-only double-invoke of this effect) — the getQuestions fallback below
    // self-heals that case, so the ref-guard alone doesn't need to survive it.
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

  const fallbackState = useGetQuestionsQuery(sessionId, {
    skip: !shouldFallback,
  });

  const isLoading = generateState.isLoading || (shouldFallback && fallbackState.isLoading);
  const isSuccess = shouldFallback ? fallbackState.isSuccess : generateState.isSuccess;
  const hasError = shouldFallback ? fallbackState.isError : generateState.isError && !shouldFallback;
  const questions = shouldFallback ? fallbackState.data : generateState.data;

  return (
    <main className="flex min-h-screen flex-col items-center gap-8 p-8">
      <h1 className="text-3xl text-center">Your interview questions</h1>

      {isLoading && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-sm">
            {shouldFallback
              ? 'Loading your questions...'
              : 'Analysing your documents and generating questions...'}
          </p>
        </div>
      )}

      {!isLoading && hasError && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-destructive">Something went wrong! Please try again.</p>
          <Button
            variant="outline"
            onClick={shouldFallback ? () => fallbackState.refetch() : triggerGenerate}
          >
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
