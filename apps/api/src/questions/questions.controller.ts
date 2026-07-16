import { Controller, Get, Param } from '@nestjs/common';
import { QuestionsService } from './questions.service';

@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Get('build/:sessionId')
  async buildInterviewQuestions(@Param('sessionId') sessionId: string) {
    return this.questionsService.buildInterviewQuestions(sessionId);
  }
}
