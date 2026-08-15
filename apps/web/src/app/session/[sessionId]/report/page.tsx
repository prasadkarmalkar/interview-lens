'use client';

import { use, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useGetResultsQuery } from '@/lib/redux/services/apiSlice';
import { useAppDispatch } from '@/lib/redux/hooks';
import { resetInterview } from '@/lib/redux/services/interviewSlice';
import { ReportSummary } from '@/components/ReportSummary';
import { QuestionAccordion } from '@/components/QuestionAccordion';
import { Button } from '@/components/ui/button';

type ReportProps = {
  params: Promise<{ sessionId: string }>;
};

const Report = ({ params }: ReportProps) => {
  const { sessionId } = use(params);
  const router = useRouter();
  const dispatch = useAppDispatch();

  const { data, isLoading, isError, isSuccess } = useGetResultsQuery(sessionId);
  const isNotCompleted = isSuccess && data.status !== 'COMPLETED';

  useEffect(() => {
    if (isNotCompleted) {
      router.replace(`/session/${sessionId}`);
    }
  }, [isNotCompleted, sessionId, router]);

  const handleStartOver = () => {
    dispatch(resetInterview());
    router.push('/');
  };

  return (
    <main className="flex min-h-screen flex-col items-center gap-8 p-8">
      {(isLoading || isNotCompleted) && !isError && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-sm">Loading your report...</p>
        </div>
      )}

      {isError && (
        <p className="text-sm text-destructive">Something went wrong! Please try again.</p>
      )}

      {isSuccess && data.status === 'COMPLETED' && (
        <div className="flex w-full max-w-2xl flex-col gap-8">
          <h1 className="text-3xl text-center">Your Report Card</h1>

          <ReportSummary questions={data.questions} overallScore={data.overallScore} />

          <QuestionAccordion questions={data.questions} />

          <Button variant="outline" onClick={handleStartOver}>
            Start over
          </Button>
        </div>
      )}
    </main>
  );
};

export default Report;
