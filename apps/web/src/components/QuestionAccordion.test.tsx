import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { QuestionResult } from '@interview-lens/shared';
import { QuestionAccordion } from './QuestionAccordion';

const results: QuestionResult[] = [
  {
    id: 'q1',
    question: 'What is a hook?',
    category: 'TECHNICAL',
    difficulty: 'EASY',
    answerText: 'A special function',
    score: 6,
    whatWentWell: 'Correct definition',
    improvements: 'Give an example',
    sampleAnswer: 'Hooks let function components use state.',
  },
  {
    id: 'q2',
    question: 'Skipped question',
    category: 'BEHAVIORAL',
    difficulty: 'MEDIUM',
    answerText: null,
    score: null,
    whatWentWell: null,
    improvements: null,
    sampleAnswer: null,
  },
];

describe('QuestionAccordion', () => {
  it('shows each scored question with its score', () => {
    render(<QuestionAccordion questions={results} />);

    expect(screen.getByRole('button', { name: /What is a hook\?/ })).toBeInTheDocument();
    expect(screen.getByText('6/10')).toBeInTheDocument();
  });

  it('leaves out questions that were not scored', () => {
    render(<QuestionAccordion questions={results} />);

    expect(screen.queryByText('Skipped question')).not.toBeInTheDocument();
  });

  it('shows the feedback when a question is opened', async () => {
    // userEvent simulates a real user: pointer events, focus, then click.
    const user = userEvent.setup();
    render(<QuestionAccordion questions={results} />);

    expect(screen.queryByText('Give an example')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /What is a hook\?/ }));

    expect(screen.getByText('A special function')).toBeVisible();
    expect(screen.getByText('Give an example')).toBeVisible();
    expect(screen.getByText('Hooks let function components use state.')).toBeVisible();
  });
});
