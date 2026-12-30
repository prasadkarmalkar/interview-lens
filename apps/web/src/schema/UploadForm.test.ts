import { describe, expect, it } from 'vitest';
import { UploadForm } from './UploadForm';

const pdf = (sizeInBytes = 1000) =>
  new File(['a'.repeat(sizeInBytes)], 'resume.pdf', { type: 'application/pdf' });

const VALID_JD = 'We are hiring a React developer.';

// Returns the first error message, or undefined when the data is valid.
const firstError = (data: unknown) =>
  UploadForm.safeParse(data).error?.issues[0].message;

describe('UploadForm schema', () => {
  it('accepts a job description and a PDF resume', () => {
    expect(UploadForm.safeParse({ jobDescription: VALID_JD, resume: pdf() }).success).toBe(true);
  });

  it('accepts a plain text resume', () => {
    const resume = new File(['My resume'], 'resume.txt', { type: 'text/plain' });

    expect(UploadForm.safeParse({ jobDescription: VALID_JD, resume }).success).toBe(true);
  });

  it('asks for a resume when none is chosen', () => {
    expect(firstError({ jobDescription: VALID_JD, resume: undefined })).toBe(
      'Please upload your resume',
    );
  });

  it('rejects other file types', () => {
    const resume = new File(['x'], 'photo.png', { type: 'image/png' });

    expect(firstError({ jobDescription: VALID_JD, resume })).toBe(
      'Invalid file type. Please upload a PDF or text file.',
    );
  });

  it('rejects a resume over 2 MB', () => {
    expect(firstError({ jobDescription: VALID_JD, resume: pdf(2 * 1024 * 1024 + 1) })).toBe(
      'Resume file size must be less than 2MB',
    );
  });

  it('uses the shared job description rules', () => {
    expect(firstError({ jobDescription: 'Too short', resume: pdf() })).toBe(
      'Job description must be at least 10 characters long.',
    );
  });
});
