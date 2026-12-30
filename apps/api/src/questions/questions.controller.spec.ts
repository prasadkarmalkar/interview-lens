import { BadRequestException } from '@nestjs/common';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

jest.mock('@xenova/transformers', () => ({ pipeline: jest.fn() }));

const SESSION_ID = 'session-1';

describe('QuestionsController', () => {
  let controller: QuestionsController;
  let questionsService: Record<
    | 'buildInterviewQuestions'
    | 'getQuestionsBySessionId'
    | 'addAnswers'
    | 'evaluateAnswers'
    | 'getSessionResults',
    jest.Mock
  >;

  beforeEach(() => {
    questionsService = {
      buildInterviewQuestions: jest.fn(),
      getQuestionsBySessionId: jest.fn(),
      addAnswers: jest.fn(),
      evaluateAnswers: jest.fn(),
      getSessionResults: jest.fn(),
    };
    controller = new QuestionsController(
      questionsService as unknown as QuestionsService,
    );
  });

  it('passes generate, questions and results requests to the service', async () => {
    questionsService.buildInterviewQuestions.mockResolvedValue(['generated']);
    questionsService.getQuestionsBySessionId.mockResolvedValue(['questions']);
    questionsService.getSessionResults.mockResolvedValue({ overallScore: 8 });

    await expect(
      controller.buildInterviewQuestions(SESSION_ID),
    ).resolves.toEqual(['generated']);
    await expect(controller.getQuestions(SESSION_ID)).resolves.toEqual([
      'questions',
    ]);
    await expect(controller.getResults(SESSION_ID)).resolves.toEqual({
      overallScore: 8,
    });

    expect(questionsService.buildInterviewQuestions).toHaveBeenCalledWith(
      SESSION_ID,
    );
    expect(questionsService.getQuestionsBySessionId).toHaveBeenCalledWith(
      SESSION_ID,
    );
    expect(questionsService.getSessionResults).toHaveBeenCalledWith(SESSION_ID);
  });

  describe('submitAnswers', () => {
    it('saves valid answers', async () => {
      const answers = [
        { questionId: 'q1', answerText: 'My answer' },
        { questionId: 'q2', answerText: '' }, // skipped question: allowed
      ];

      await controller.submitAnswers(SESSION_ID, answers);

      expect(questionsService.addAnswers).toHaveBeenCalledWith(
        SESSION_ID,
        answers,
      );
    });

    it.each([
      ['is not a list', { questionId: 'q1', answerText: 'Hi' }],
      ['has no questionId', [{ answerText: 'Hi' }]],
      ['has an empty questionId', [{ questionId: '', answerText: 'Hi' }]],
      ['has a non-text answer', [{ questionId: 'q1', answerText: 42 }]],
    ])('rejects a body that %s', async (_case, body) => {
      await expect(controller.submitAnswers(SESSION_ID, body)).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.submitAnswers(SESSION_ID, body)).rejects.toThrow(
        /^Invalid answers: /,
      );
      expect(questionsService.addAnswers).not.toHaveBeenCalled();
    });
  });

  describe('evaluateAnswers', () => {
    it('runs the evaluation and returns { success: true }', async () => {
      questionsService.evaluateAnswers.mockResolvedValue([]);

      await expect(controller.evaluateAnswers(SESSION_ID)).resolves.toEqual({
        success: true,
      });
      expect(questionsService.evaluateAnswers).toHaveBeenCalledWith(SESSION_ID);
    });

    it('passes errors from the service through', async () => {
      questionsService.evaluateAnswers.mockRejectedValue(
        new BadRequestException('Not ready'),
      );

      await expect(controller.evaluateAnswers(SESSION_ID)).rejects.toThrow(
        'Not ready',
      );
    });
  });
});
