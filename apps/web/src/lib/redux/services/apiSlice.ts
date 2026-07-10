import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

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
  }),
});

export const { useUploadFilesMutation } = baseApi;