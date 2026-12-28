import z from 'zod';
import { jobDescriptionSchema } from '@interview-lens/shared';

export const UploadForm = z.object({
    // Shared with the API, so the form and POST /upload apply the same rules.
    jobDescription: jobDescriptionSchema,
    // Browser-only: z.file() validates a File object; the API checks the upload with Multer.
    resume: z.file('Please upload your resume').max(2097152, 'Resume file size must be less than 2MB').mime(['application/pdf', 'text/plain'], 'Invalid file type. Please upload a PDF or text file.')
})
