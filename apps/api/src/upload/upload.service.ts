import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DocumentType, SessionStatus } from 'src/generated/prisma/enums';
import { PrismaService } from 'src/prisma/prisma.service';
import { DocumentService } from './document.service';
import { ChunkingService } from '../embedding/chunking.service';
import { EmbeddingService } from '../embedding/embedding.service';

@Injectable()
export class UploadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documentService: DocumentService,
    private readonly chunkingService: ChunkingService,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async createSession(jobDescription: string, resumeFile: Express.Multer.File) {
    // Extract and sanitise both texts
    const cleanJd = this.documentService.sanitizeText(jobDescription);
    const resumeRaw = await this.documentService.extractText(resumeFile);
    const cleanResume = this.documentService.sanitizeText(resumeRaw);
    const session = await this.prisma.session.create({
      data: {
        status: SessionStatus.ANALYZING,
        documents: {
          create: [
            {
              type: DocumentType.JOB_DESCRIPTION,
              rawText: cleanJd,
              fileName: 'job_description',
            },
            {
              type: DocumentType.RESUME,
              fileName: resumeFile.originalname,
              rawText: cleanResume,
            },
          ],
        },
      },
      include: { documents: true },
    });

    const documentId = session.documents.find(
      (doc) => doc.type === DocumentType.RESUME,
    )?.id;
    if (!documentId) {
      throw new InternalServerErrorException(
        'Resume document not found in session.',
      );
    }

    const chunks = this.chunkingService.chunkString(cleanResume, 200, 50);
    await this.prisma.chunk.createMany({
      data: chunks.map((chunk, index) => ({
        content: chunk,
        documentId: documentId,
        chunkIndex: index,
      })),
    });

    const createdChunks = await this.prisma.chunk.findMany({
      where: { documentId },
    });

    // Generated one at a time; parallelizing is a later optimization.
    for (const chunk of createdChunks) {
      const embedding = await this.embeddingService.getEmbeddings(
        chunk.content,
      );
      const vectorString = JSON.stringify(embedding);
      await this.prisma
        .$executeRaw`UPDATE "Chunk" SET embedding = ${vectorString}::vector WHERE id = ${chunk.id}`;
    }

    return {
      sessionId: session.id,
      status: session.status,
      documents: session.documents.map((doc) => ({
        id: doc.id,
        type: doc.type,
        fileName: doc.fileName,
        textLength: doc.rawText.length,
      })),
    };
  }
}
