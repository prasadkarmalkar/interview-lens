import z from 'zod';

export const UploadForm = z.object({
    jobDescription: z.string().trim().min(10, 'Job description must be at least 10 characters long').max(200, 'Job description must be at most 200 characters long'),
    resume: z.file('Please upload your resume').max(2097152, 'Resume file size must be less than 2MB').mime(['application/pdf', 'text/plain'], 'Invalid file type. Please upload a PDF or text file.')
})
