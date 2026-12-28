import { z } from 'zod';

// These mirror the enums in apps/api/prisma/schema.prisma. They are defined
// here instead of imported from Prisma, because the web app bundles this
// package and must not pull in database code. The API has a compile-time
// check (src/common/shared-contract.check.ts) that fails the build if the two
// ever differ.

export const questionCategorySchema = z.enum([
  'TECHNICAL',
  'BEHAVIORAL',
  'ROLE_SPECIFIC',
]);
export type QuestionCategory = z.infer<typeof questionCategorySchema>;

export const questionDifficultySchema = z.enum(['EASY', 'MEDIUM', 'HARD']);
export type QuestionDifficulty = z.infer<typeof questionDifficultySchema>;

export const sessionStatusSchema = z.enum([
  'UPLOADING',
  'ANALYZING',
  'GENERATING',
  'READY',
  'INTERVIEWING',
  'EVALUATING',
  'COMPLETED',
]);
export type SessionStatus = z.infer<typeof sessionStatusSchema>;
