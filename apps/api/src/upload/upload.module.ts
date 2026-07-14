import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { DocumentService } from './document.service';
import { EmbeddingService } from 'src/embedding/embedding.service';
import { ChunkingService } from 'src/embedding/chunking.service';
@Module({
  imports: [
    MulterModule.register({
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
      },
    }),
    EmbeddingService,
    ChunkingService,
  ],
  controllers: [UploadController],
  providers: [UploadService, DocumentService],
})
export class UploadModule {}
