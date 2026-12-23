import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { UploadService } from './upload.service';
import {
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_DESCRIPTION_MIN_LENGTH,
} from './upload.constants';

@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(FileFieldsInterceptor([{ name: 'resume', maxCount: 1 }]))
  async uploadFiles(
    @UploadedFiles() files: { resume?: Express.Multer.File[] },
    @Body('jobDescription') jobDescription: string,
  ) {
    const resumeFile = files.resume?.[0];
    const trimmedJd = jobDescription?.trim() ?? '';
    if (!trimmedJd) {
      throw new BadRequestException('Job description text is required.');
    }
    if (trimmedJd.length < JOB_DESCRIPTION_MIN_LENGTH) {
      throw new BadRequestException(
        `Job description must be at least ${JOB_DESCRIPTION_MIN_LENGTH} characters long.`,
      );
    }
    if (trimmedJd.length > JOB_DESCRIPTION_MAX_LENGTH) {
      throw new BadRequestException(
        `Job description must be at most ${JOB_DESCRIPTION_MAX_LENGTH} characters long.`,
      );
    }
    if (!resumeFile) {
      throw new BadRequestException('Resume file is required.');
    }

    return this.uploadService.createSession(jobDescription, resumeFile);
  }
}
