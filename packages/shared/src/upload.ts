import { z } from 'zod';

export const JOB_DESCRIPTION_MIN_LENGTH = 10;
export const JOB_DESCRIPTION_MAX_LENGTH = 10000;

// Used by the upload form (web) and the POST /upload endpoint (api), so the
// browser and the server always apply the same rules and messages.
export const jobDescriptionSchema = z
  .string('Job description is required.')
  .trim()
  .min(
    JOB_DESCRIPTION_MIN_LENGTH,
    `Job description must be at least ${JOB_DESCRIPTION_MIN_LENGTH} characters long.`,
  )
  .max(
    JOB_DESCRIPTION_MAX_LENGTH,
    // Fixed locale so server and browser format the number the same way.
    `Job description must be at most ${JOB_DESCRIPTION_MAX_LENGTH.toLocaleString('en-US')} characters long.`,
  );
