// The Redux store (AR-0048): Redux Toolkit with the RTK Query API slice, the session (AR-0052) and
// the event feed (AR-0056), and the sounds for the server's answers (AR-0397).
// `makeStore` gives tests a fresh store each time.
import { configureStore } from '@reduxjs/toolkit';
import { sessionSlice } from '../auth/session';
import { feedSlice } from '../galaxy/feed';
import { api } from './api';
import { soundMiddleware } from './sound-middleware';

export function makeStore() {
  return configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      [sessionSlice.name]: sessionSlice.reducer,
      [feedSlice.name]: feedSlice.reducer,
    },
    middleware: (getDefault) => getDefault().concat(api.middleware, soundMiddleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
