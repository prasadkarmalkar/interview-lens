import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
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

  @Patch(':sessionId/answers')
  async submitAnswers(
    @Param('sessionId') sessionId: string,
    @Body() answers: { questionId: string; answerText: string }[],
  ) {
    return this.questionsService.addAnswers(sessionId, answers);
  }

  @Post(':sessionId/evaluate')
  async evaluateAnswers(@Param('sessionId') sessionId: string) {
    await this.questionsService.evaluateAnswers(sessionId);
    return { success: true };
  }

  @Get(':sessionId/results')
  async getResults(@Param('sessionId') sessionId: string) {
    return this.questionsService.getSessionResults(sessionId);
  }
}
