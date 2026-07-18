import { Controller, Get, Param, Post } from '@nestjs/common';
import { QuestionsService } from './questions.service';

@Controller('sessions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Post(':sessionId/generate-questions')
  async buildInterviewQuestions(@Param('sessionId') sessionId: string) {
    return this.questionsService.buildInterviewQuestions(sessionId);
  }

  @Get(':sessionId/questions')
  async getQuestions(@Param('sessionId') sessionId: string) {
    return this.questionsService.getQuestionsBySessionId(sessionId);
  }
}
