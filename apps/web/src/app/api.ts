// The RTK Query API (AR-0048, AR-0052). One API slice for the whole app; features add their
// endpoints with `api.injectEndpoints` in their own folders. The base query adds the access token,
// refreshes it on a 401 and turns failures into `ApiError`s (base-query.ts).
import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery } from './base-query';

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Profile', 'View', 'DevClock', 'DevGalaxies', 'Galaxies', 'Invites'],
  endpoints: () => ({}),
});
