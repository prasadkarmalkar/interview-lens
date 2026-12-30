import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { QuestionResult } from '@interview-lens/shared';
import { ReportSummary } from './ReportSummary';

const result = (
  id: string,
  category: QuestionResult['category'],
  score: number | null,
): QuestionResult => ({
  id,
  question: `Question ${id}`,
  category,
  difficulty: 'MEDIUM',
  answerText: 'An answer',
  score,
  whatWentWell: null,
  improvements: null,
  sampleAnswer: null,
});

describe('ReportSummary', () => {
  it('shows the overall score and how many questions were evaluated', () => {
    render(
      <ReportSummary
        overallScore={7.5}
        questions={[result('1', 'TECHNICAL', 7), result('2', 'TECHNICAL', 8)]}
      />,
    );

    expect(screen.getByText('7.5')).toBeInTheDocument();
    expect(screen.getByText('2 questions evaluated')).toBeInTheDocument();
  });

  it('uses "question" for exactly one', () => {
    render(<ReportSummary overallScore={7} questions={[result('1', 'TECHNICAL', 7)]} />);

    expect(screen.getByText('1 question evaluated')).toBeInTheDocument();
  });

  it('shows the average score for each category, rounded to 1 decimal', () => {
    render(
      <ReportSummary
        overallScore={7}
        questions={[
          result('1', 'TECHNICAL', 7),
          result('2', 'TECHNICAL', 8),
          result('3', 'TECHNICAL', 8), // (7 + 8 + 8) / 3 = 7.67 -> 7.7
          result('4', 'BEHAVIORAL', 5),
        ]}
      />,
    );

    expect(screen.getByText('Technical')).toBeInTheDocument();
    expect(screen.getByText('7.7/10')).toBeInTheDocument();
    expect(screen.getByText('Behavioral')).toBeInTheDocument();
    expect(screen.getByText('5/10')).toBeInTheDocument();
  });

  it('skips unanswered questions and categories with no scores', () => {
    render(
      <ReportSummary
        overallScore={6}
        questions={[result('1', 'TECHNICAL', 6), result('2', 'ROLE_SPECIFIC', null)]}
      />,
    );

    expect(screen.getByText('1 question evaluated')).toBeInTheDocument();
    // queryBy... returns null instead of throwing, for checking that something is absent.
    expect(screen.queryByText('Role-specific')).not.toBeInTheDocument();
  });
});
