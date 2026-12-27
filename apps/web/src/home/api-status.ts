// The shell's connection check (AR-0048): asks the API who is signed in. Any answer in the API's
// own shapes proves the app reached it through `/api`; a 401 just means nobody is signed in yet.
// A failed proxy answers in some other shape, so that counts as unreachable.

import { ErrorResponseSchema } from '@astral-reach/sim';
import { api } from '../app/api';

export type ApiStatus =
  | { readonly reached: true; readonly signedIn: boolean }
  | { readonly reached: false; readonly detail: string };

export const apiStatusApi = api.injectEndpoints({
  endpoints: (build) => ({
    apiStatus: build.query<ApiStatus, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('me');
        if (result.error === undefined) return { data: { reached: true, signedIn: true } };
        const { status, data } = result.error;
        if (ErrorResponseSchema.safeParse(data).success) {
          return { data: { reached: true, signedIn: status !== 401 } };
        }
        return { data: { reached: false, detail: String(status) } };
      },
    }),
  }),
});

export const { useApiStatusQuery } = apiStatusApi;
