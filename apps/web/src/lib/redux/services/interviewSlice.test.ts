import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Question } from '@interview-lens/shared';
import type { RootState } from '@/lib/redux/store';
import {
  answerQuestion,
  finishInterview,
  interviewSlice,
  interviewStatus,
  nextQuestion,
  previousQuestion,
  resetInterview,
  selectAnswersPayload,
  selectCurrentAnswer,
  selectCurrentQuestion,
  selectHasNextQuestion,
  selectInterviewStatus,
  selectProgressPercentage,
  startInterview,
} from './interviewSlice';

const questions: Question[] = [
  { id: 'q1', question: 'First?', category: 'TECHNICAL', difficulty: 'EASY' },
  { id: 'q2', question: 'Second?', category: 'BEHAVIORAL', difficulty: 'MEDIUM' },
  { id: 'q3', question: 'Third?', category: 'ROLE_SPECIFIC', difficulty: 'HARD' },
];

// A real Redux store with only the interview slice. Testing through the store
// (dispatch an action, read with a selector) is how the components use it too.
function createStore() {
  const store = configureStore({ reducer: { interview: interviewSlice.reducer } });
  return {
    dispatch: store.dispatch,
    // The selectors expect the whole app state; this store only has the part they read.
    state: () => store.getState() as unknown as RootState,
  };
}

describe('interviewSlice', () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    store = createStore();
    store.dispatch(startInterview({ sessionId: 'session-1', questions }));
  });

  it('starts at the first question with no answers', () => {
    expect(selectCurrentQuestion(store.state())).toEqual(questions[0]);
    expect(selectCurrentAnswer(store.state())).toBe('');
    expect(selectInterviewStatus(store.state())).toBe(interviewStatus.active);
  });

  it('moves forward and back between questions', () => {
    store.dispatch(nextQuestion());
    expect(selectCurrentQuestion(store.state())).toEqual(questions[1]);

    store.dispatch(previousQuestion());
    expect(selectCurrentQuestion(store.state())).toEqual(questions[0]);
  });

  it('does not go back past the first question', () => {
    store.dispatch(previousQuestion());

    expect(selectCurrentQuestion(store.state())).toEqual(questions[0]);
  });

  it('finishes the interview after the last question', () => {
    store.dispatch(nextQuestion());
    store.dispatch(nextQuestion());
    expect(selectHasNextQuestion(store.state())).toBe(false);

    store.dispatch(nextQuestion());

    expect(selectInterviewStatus(store.state())).toBe(interviewStatus.finished);
    expect(selectCurrentQuestion(store.state())).toEqual(questions[2]); // stays on the last one
  });

  it('can be finished early', () => {
    store.dispatch(finishInterview());

    expect(selectInterviewStatus(store.state())).toBe(interviewStatus.finished);
  });

  it('remembers the answer for each question', () => {
    store.dispatch(answerQuestion({ index: 0, answer: 'Answer one' }));
    store.dispatch(nextQuestion());
    expect(selectCurrentAnswer(store.state())).toBe('');

    store.dispatch(previousQuestion());
    expect(selectCurrentAnswer(store.state())).toBe('Answer one');
  });

  it('reports progress as the share of questions already passed', () => {
    expect(selectProgressPercentage(store.state())).toBe(0);

    store.dispatch(nextQuestion());

    expect(selectProgressPercentage(store.state())).toBeCloseTo(33.33, 1);
  });

  it('builds the answers payload for the API, with "" for skipped questions', () => {
    store.dispatch(answerQuestion({ index: 0, answer: 'Answer one' }));
    store.dispatch(answerQuestion({ index: 2, answer: 'Answer three' }));

    expect(selectAnswersPayload(store.state())).toEqual([
      { questionId: 'q1', answerText: 'Answer one' },
      { questionId: 'q2', answerText: '' },
      { questionId: 'q3', answerText: 'Answer three' },
    ]);
  });

  it('saves its state in sessionStorage so a page refresh keeps the progress', () => {
    store.dispatch(answerQuestion({ index: 0, answer: 'Answer one' }));

    const saved = JSON.parse(sessionStorage.getItem('interview-state') ?? '{}');
    expect(saved).toMatchObject({
      sessionId: 'session-1',
      answers: { 0: 'Answer one' },
    });
  });

  it('clears everything, including sessionStorage, on reset', () => {
    store.dispatch(resetInterview());

    expect(selectCurrentQuestion(store.state())).toBeUndefined();
    expect(selectInterviewStatus(store.state())).toBe(interviewStatus.idle);
    expect(sessionStorage.getItem('interview-state')).toBeNull();
  });
});
