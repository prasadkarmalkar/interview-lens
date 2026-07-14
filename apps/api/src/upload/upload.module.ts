import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { DocumentService } from './document.service';
import { EmbeddingModule } from 'src/embedding/embedding.module';
@Module({
  imports: [
    MulterModule.register({
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
      },
    }),
    EmbeddingModule,
  ],
  controllers: [UploadController],
  providers: [UploadService, DocumentService],
})
export class UploadModule {}
