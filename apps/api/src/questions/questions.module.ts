import { Module } from '@nestjs/common';
import { QuestionsService } from './questions.service';
import { QuestionsController } from './questions.controller';
import { EmbeddingModule } from 'src/embedding/embedding.module';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsService],
  imports: [EmbeddingModule],
})
export class QuestionsModule {}
