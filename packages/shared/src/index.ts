// Public entry point of @interview-lens/shared.
//
// Put code here that BOTH apps need, so it is written once:
// - constants      e.g. job description length limits
// - zod schemas    the API contract: request bodies and response shapes
// - types          inferred from those schemas with z.infer
//
// Don't import Prisma or anything server-only here: the web app bundles this
// package into the browser.
//
// Add each module as its own file and re-export it below.

export * from './enums';
export * from './session';
export * from './upload';
