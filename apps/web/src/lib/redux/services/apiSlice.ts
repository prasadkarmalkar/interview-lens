import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { Question } from "@/types/question";
import { SessionResults } from "@/types/results";

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: process.env.NEXT_PUBLIC_API_URL,
  }),
  endpoints: (build) => ({
    uploadFiles: build.mutation<{sessionId: string}, FormData>({
      query: (formData) => ({
        url: `/upload/`,
        method: "POST",
        body: formData,
      }),
    }),
    generateQuestions: build.mutation<Question[], string>({
      query: (sessionId) => ({
        url: `/sessions/${sessionId}/generate-questions`,
        method: "POST"
      })
    }),
    getQuestions: build.query<Question[], string>({
      query: (sessionId) => ({
        url: `/sessions/${sessionId}/questions`,
      })
    }),
    submitAnswers: build.mutation<
      void,
      { sessionId: string; answers: { questionId: string; answerText: string }[] }
    >({
      query: ({ sessionId, answers }) => ({
        url: `/sessions/${sessionId}/answers`,
        method: "PATCH",
        body: answers,
      }),
    }),
    evaluateAnswers: build.mutation<{ success: boolean }, string>({
      query: (sessionId) => ({
        url: `/sessions/${sessionId}/evaluate`,
        method: "POST",
      }),
    }),
    getResults: build.query<SessionResults, string>({
      query: (sessionId) => ({
        url: `/sessions/${sessionId}/results`,
      }),
    })
  }),
});

export const {
  useUploadFilesMutation,
  useGenerateQuestionsMutation,
  useGetQuestionsQuery,
  useSubmitAnswersMutation,
  useEvaluateAnswersMutation,
  useGetResultsQuery,
} = baseApi;