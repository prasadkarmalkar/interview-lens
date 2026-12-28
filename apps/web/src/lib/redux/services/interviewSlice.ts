import { createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Question } from '@interview-lens/shared';
import type { RootState } from '@/lib/redux/store';

enum interviewStatus {
    idle = 'idle',
    active = 'active',
    finished = 'finished'
}

interface interviewSliceType {
    sessionId: string | null,
    questions: Question[],
    currentIndex: number,
    answers: Record<string, string>,
    status: interviewStatus,
}

const STORAGE_KEY = 'interview-state';

const blankState: interviewSliceType = {
    sessionId: null,
    questions: [],
    currentIndex: 0,
    answers: {},
    status: interviewStatus.idle,
};

const loadPersistedState = (): interviewSliceType | null => {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as interviewSliceType) : null;
    } catch {
        return null;
    }
};

const persistState = (state: interviewSliceType) => {
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
        // sessionStorage may be unavailable (SSR, private browsing, quota exceeded) — safe to skip
    }
};

const clearPersistedState = () => {
    try {
        sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // see above
    }
};

const initialState: interviewSliceType = loadPersistedState() ?? blankState;

export const interviewSlice = createSlice({
    name: 'interview',
    initialState,
    reducers: {
        startInterview: (
            state,
            action: PayloadAction<{ sessionId: string, questions: Question[] }>,
        ) => {
            state.sessionId = action.payload.sessionId;
            state.questions = action.payload.questions;
            state.currentIndex = 0;
            state.answers = {};
            state.status = interviewStatus.active;
            persistState(state);
        },
        answerQuestion: (state, action: PayloadAction<{ index: number, answer: string }>) => {
            state.answers[action.payload.index] = action.payload.answer;
            persistState(state);
        },
        nextQuestion: (state) => {
            if (state.currentIndex < state.questions.length - 1) {
                state.currentIndex += 1;
            } else {
                state.status = interviewStatus.finished;
            }
            persistState(state);
        },
        previousQuestion: (state) => {
            if (state.currentIndex > 0) {
                state.currentIndex -= 1;
            }
            persistState(state);
        },
        finishInterview: (state) => {
            state.status = interviewStatus.finished;
            persistState(state);
        },
        resetInterview: () => {
            clearPersistedState();
            return blankState;
        },
    },
});

export const { startInterview, answerQuestion, nextQuestion, previousQuestion, finishInterview, resetInterview } = interviewSlice.actions;
export { interviewStatus };

export const selectCurrentQuestion = (state: RootState) =>
    state.interview.questions[state.interview.currentIndex];

export const selectQuestionCount = (state: RootState) => state.interview.questions.length;

export const selectCurrentIndex = (state: RootState) => state.interview.currentIndex;

export const selectInterviewStatus = (state: RootState) => state.interview.status;

export const selectInterviewSessionId = (state: RootState) => state.interview.sessionId;

export const selectCurrentAnswer = (state: RootState) =>
    state.interview.answers[state.interview.currentIndex] ?? '';

export const selectHasNextQuestion = (state: RootState) =>
    state.interview.currentIndex < state.interview.questions.length - 1;

export const selectProgressPercentage = (state: RootState) => {
    const { currentIndex, questions } = state.interview;
    return questions.length === 0 ? 0 : (currentIndex / questions.length) * 100;
};

const selectInterviewQuestions = (state: RootState) => state.interview.questions;
const selectInterviewAnswers = (state: RootState) => state.interview.answers;

export const selectAnswersPayload = createSelector(
    [selectInterviewQuestions, selectInterviewAnswers],
    (questions, answers) =>
        questions.map((question, index) => ({
            questionId: question.id,
            answerText: answers[index] ?? '',
        })),
);
