import { Injectable } from '@nestjs/common';
import { DocumentType, SessionStatus } from 'src/generated/prisma/enums';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class UploadService {
  constructor(private readonly prisma: PrismaService) {}

  async createSession(jobDescription: string, resumeFile: Express.Multer.File) {
    const session = await this.prisma.session.create({
      data: {
        status: SessionStatus.UPLOADING,
        documents: {
          create: [
            {
              type: DocumentType.JOB_DESCRIPTION,
              rawText: jobDescription,
              fileName: 'job_description',
            },
            {
              type: DocumentType.RESUME,
              fileName: resumeFile.originalname,
              rawText: '',
            },
          ],
        },
      },
      include: { documents: true },
    });

    return {
      sessionId: session.id,
      status: session.status,
      documents: session.documents.map((doc) => ({
        id: doc.id,
        type: doc.type,
        fileName: doc.fileName,
      })),
    };
  }
}
