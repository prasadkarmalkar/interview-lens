// Compile-time check: the enums in @interview-lens/shared must match the
// Prisma enums exactly. If someone adds a value (e.g. a new SessionStatus) to
// schema.prisma but not to packages/shared/src/enums.ts, or the other way
// round, the TypeScript build fails here instead of the app breaking at
// runtime. Type-only: this file emits no JavaScript.

import type {
  QuestionCategory as SharedQuestionCategory,
  QuestionDifficulty as SharedQuestionDifficulty,
  SessionStatus as SharedSessionStatus,
} from '@interview-lens/shared';
import type {
  QuestionCategory,
  QuestionDifficulty,
  SessionStatus,
} from 'src/generated/prisma/enums';

// true only if A and B contain exactly the same members. The [] wrappers stop
// TypeScript from checking each union member separately.
type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;

export type QuestionCategoryMatches = Assert<
  Equal<SharedQuestionCategory, QuestionCategory>
>;
export type QuestionDifficultyMatches = Assert<
  Equal<SharedQuestionDifficulty, QuestionDifficulty>
>;
export type SessionStatusMatches = Assert<
  Equal<SharedSessionStatus, SessionStatus>
>;
