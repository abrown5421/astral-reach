// The player's own profile (AR-0035, AR-0053): `GET /api/me`, checked against its schema in
// development builds. Screens that change the profile invalidate the `Profile` tag.
import { ProfileResponseSchema, type ProfileResponse } from '@astral-reach/sim';
import { api } from '../app/api';
import { checkResponse } from '../app/validate';

export const profileApi = api.injectEndpoints({
  endpoints: (build) => ({
    profile: build.query<ProfileResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('me');
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The profile', ProfileResponseSchema, result.data);
      },
      providesTags: ['Profile'],
    }),
  }),
});

export const { useProfileQuery } = profileApi;
