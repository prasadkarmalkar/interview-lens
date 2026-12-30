import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Question } from '@interview-lens/shared';
import { QuestionsByCategory } from './QuestionsByCategory';

const questions: Question[] = [
  { id: '1', question: 'Tell me about a conflict.', category: 'BEHAVIORAL', difficulty: 'MEDIUM' },
  { id: '2', question: 'What is a hook?', category: 'TECHNICAL', difficulty: 'EASY' },
  { id: '3', question: 'Explain the event loop.', category: 'TECHNICAL', difficulty: 'HARD' },
];

describe('QuestionsByCategory', () => {
  it('shows a heading per category, in the fixed order', () => {
    render(<QuestionsByCategory questions={questions} />);

    // getAllByRole('heading') finds every <h1>-<h6>, the way a screen reader would.
    const headings = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(headings).toEqual(['Technical', 'Behavioral']);
  });

  it('lists each category’s questions with their difficulty', () => {
    render(<QuestionsByCategory questions={questions} />);

    const technical = screen.getByRole('heading', { name: 'Technical' }).closest('section')!;
    const items = within(technical).getAllByRole('listitem');

    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('What is a hook?');
    expect(items[0]).toHaveTextContent('easy');
    expect(items[1]).toHaveTextContent('Explain the event loop.');
  });
});
