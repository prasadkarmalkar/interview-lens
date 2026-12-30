import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CategoryBadge, DifficultyBadge, ScoreBadge } from './QuestionBadges';

describe('QuestionBadges', () => {
  it('shows a readable category name', () => {
    render(<CategoryBadge category="ROLE_SPECIFIC" />);

    // screen.getByText finds an element by the text a user would see.
    expect(screen.getByText('Role-specific')).toBeInTheDocument();
  });

  it('shows the difficulty in lowercase', () => {
    render(<DifficultyBadge difficulty="HARD" />);

    expect(screen.getByText('hard')).toBeInTheDocument();
  });

  // it.each with a table: same test, different inputs.
  it.each([
    [9, 'text-green-700'],
    [8, 'text-green-700'],
    [7, 'text-amber-700'],
    [5, 'text-amber-700'],
    [4, 'text-red-700'],
  ])('colours a score of %i with %s', (score, colourClass) => {
    render(<ScoreBadge score={score} />);

    expect(screen.getByText(`${score}/10`)).toHaveClass(colourClass);
  });
});
