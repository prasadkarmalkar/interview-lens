import { BadRequestException } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

jest.mock('@xenova/transformers', () => ({ pipeline: jest.fn() }));

const resume = {
  mimetype: 'application/pdf',
  buffer: Buffer.from('%PDF'),
} as Express.Multer.File;

const VALID_JD = 'We are hiring a React developer.';

describe('UploadController', () => {
  let controller: UploadController;
  let uploadService: { createSession: jest.Mock };

  beforeEach(() => {
    uploadService = {
      createSession: jest.fn().mockResolvedValue({ sessionId: 'session-1' }),
    };
    // A controller is just a class: we can build it with a fake service,
    // without starting Nest.
    controller = new UploadController(
      uploadService as unknown as UploadService,
    );
  });

  it('creates a session from a valid upload', async () => {
    const result = await controller.uploadFiles({ resume: [resume] }, VALID_JD);

    expect(result).toEqual({ sessionId: 'session-1' });
    expect(uploadService.createSession).toHaveBeenCalledWith(VALID_JD, resume);
  });

  it('trims the job description before saving it', async () => {
    await controller.uploadFiles({ resume: [resume] }, `  ${VALID_JD}\n`);

    expect(uploadService.createSession).toHaveBeenCalledWith(VALID_JD, resume);
  });

  // it.each runs the same test once per row. Handy for "bad input" lists.
  it.each([
    ['missing', undefined, 'Job description is required.'],
    ['not text', 42, 'Job description is required.'],
    [
      'too short',
      'React dev',
      'Job description must be at least 10 characters long.',
    ],
    [
      'only spaces',
      '            ',
      'Job description must be at least 10 characters long.',
    ],
    [
      'too long',
      'a'.repeat(10001),
      'Job description must be at most 10,000 characters long.',
    ],
  ])(
    'rejects a job description that is %s',
    async (_case, jobDescription, message) => {
      await expect(
        controller.uploadFiles({ resume: [resume] }, jobDescription),
      ).rejects.toThrow(new BadRequestException(message));
      expect(uploadService.createSession).not.toHaveBeenCalled();
    },
  );

  it('accepts a job description of exactly 10,000 characters', async () => {
    await controller.uploadFiles({ resume: [resume] }, 'a'.repeat(10000));

    expect(uploadService.createSession).toHaveBeenCalled();
  });

  it('rejects an upload without a resume', async () => {
    await expect(controller.uploadFiles({}, VALID_JD)).rejects.toThrow(
      'Resume file is required.',
    );
    expect(uploadService.createSession).not.toHaveBeenCalled();
  });
});
