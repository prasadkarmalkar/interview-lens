import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { jobDescriptionSchema } from '@interview-lens/shared';
import { UploadService } from './upload.service';

@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(FileFieldsInterceptor([{ name: 'resume', maxCount: 1 }]))
  async uploadFiles(
    @UploadedFiles() files: { resume?: Express.Multer.File[] },
    @Body('jobDescription') jobDescription: unknown,
  ) {
    // Same schema as the web upload form, so both sides apply the same rules.
    const parsedJd = jobDescriptionSchema.safeParse(jobDescription);
    if (!parsedJd.success) {
      throw new BadRequestException(parsedJd.error.issues[0].message);
    }

    const resumeFile = files.resume?.[0];
    if (!resumeFile) {
      throw new BadRequestException('Resume file is required.');
    }

    return this.uploadService.createSession(parsedJd.data, resumeFile);
  }
}
