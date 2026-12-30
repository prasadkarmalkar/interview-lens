import { describe, expect, it } from 'vitest';
import type { Question } from '@interview-lens/shared';
import { CATEGORY_ORDER, groupQuestionsByCategory } from './groupQuestionsByCategory';

const question = (id: string, category: Question['category']): Question => ({
  id,
  question: `Question ${id}`,
  category,
  difficulty: 'EASY',
});

describe('groupQuestionsByCategory', () => {
  it('puts each question under its category, keeping the original order', () => {
    const questions = [
      question('1', 'TECHNICAL'),
      question('2', 'BEHAVIORAL'),
      question('3', 'TECHNICAL'),
    ];

    const grouped = groupQuestionsByCategory(questions);

    expect(grouped.TECHNICAL?.map((q) => q.id)).toEqual(['1', '3']);
    expect(grouped.BEHAVIORAL?.map((q) => q.id)).toEqual(['2']);
  });

  it('leaves out categories that have no questions', () => {
    const grouped = groupQuestionsByCategory([question('1', 'TECHNICAL')]);

    expect(grouped).not.toHaveProperty('ROLE_SPECIFIC');
  });

  it('returns an empty object for an empty list', () => {
    expect(groupQuestionsByCategory([])).toEqual({});
  });

  it('lists the categories in display order', () => {
    expect(CATEGORY_ORDER).toEqual(['TECHNICAL', 'BEHAVIORAL', 'ROLE_SPECIFIC']);
  });
});
