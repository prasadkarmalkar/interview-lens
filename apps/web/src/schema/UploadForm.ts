import z from 'zod';

// Keep in sync with apps/api/src/upload/upload.constants.ts
export const JOB_DESCRIPTION_MIN_LENGTH = 10;
export const JOB_DESCRIPTION_MAX_LENGTH = 10000;

export const UploadForm = z.object({
    jobDescription: z.string().trim()
        .min(JOB_DESCRIPTION_MIN_LENGTH, `Job description must be at least ${JOB_DESCRIPTION_MIN_LENGTH} characters long`)
        .max(JOB_DESCRIPTION_MAX_LENGTH, `Job description must be at most ${JOB_DESCRIPTION_MAX_LENGTH.toLocaleString()} characters long`),
    resume: z.file('Please upload your resume').max(2097152, 'Resume file size must be less than 2MB').mime(['application/pdf', 'text/plain'], 'Invalid file type. Please upload a PDF or text file.')
})
