import { configureStore } from "@reduxjs/toolkit";
import { baseApi } from "./services/apiSlice";
import { setupListeners } from '@reduxjs/toolkit/query';
import { sessionSlice } from "./services/sessionSlice";
export const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
    'session': sessionSlice.reducer
  },
  // Adding the api middleware enables caching, invalidation, polling,
  // and other useful features of `rtk-query`.
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(baseApi.middleware),
});

setupListeners(store.dispatch)