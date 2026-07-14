import { Module } from '@nestjs/common';
import { QuestionsService } from './questions.service';
import { EmbeddingModule } from 'src/embedding/embedding.module';

@Module({
  providers: [QuestionsService],
  imports: [EmbeddingModule],
})
export class QuestionsModule {}
