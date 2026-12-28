import type { QuestionCategory } from '@interview-lens/shared';

export const CATEGORY_ORDER: QuestionCategory[] = ['TECHNICAL', 'BEHAVIORAL', 'ROLE_SPECIFIC'];

export const groupQuestionsByCategory = <T extends { category: QuestionCategory }>(
  questions: T[],
) =>
  questions.reduce<Partial<Record<QuestionCategory, T[]>>>((groups, question) => {
    (groups[question.category] ??= []).push(question);
    return groups;
  }, {});
