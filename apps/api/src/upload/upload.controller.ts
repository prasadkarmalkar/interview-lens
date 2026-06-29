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
    if (!jobDescription?.trim()) {
      throw new BadRequestException('Job description text is required.');
    }
    if (!resumeFile) {
      throw new BadRequestException('Resume file is required.');
    }

    return this.uploadService.createSession(jobDescription, resumeFile);
  }
}
