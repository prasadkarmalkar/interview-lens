import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    // Builds a small Nest module with just this controller, the same way
    // Nest wires things up when the app starts.
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get(AppController);
  });

  describe('check', () => {
    it('reports that the API is up', () => {
      expect(appController.check()).toEqual({
        status: 'ok',
        app: 'InterviewLens API',
      });
    });
  });
});
