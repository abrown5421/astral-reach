// The Redux store (AR-0048): Redux Toolkit with the RTK Query API slice. `makeStore` gives tests a
// fresh store each time.

import { configureStore } from '@reduxjs/toolkit';
import { api } from './api';

export function makeStore() {
  return configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
