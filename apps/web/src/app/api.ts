// The RTK Query API (AR-0048). One API slice for the whole app; features add their endpoints with
// `api.injectEndpoints` in their own folders. AR-0052 replaces the base query with one that adds
// the access token, refreshes it on a 401 and parses the shared error format.

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { apiBaseUrl } from '../settings';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: apiBaseUrl() }),
  endpoints: () => ({}),
});
