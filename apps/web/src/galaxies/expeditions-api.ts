// The galaxy screens' endpoints (AR-0099): the account's galaxies, what stands between it and
// Begin Expedition, beginning an expedition, previewing and joining by invite code (AR-0095), and
// a Commander's invite codes. Joining anywhere changes the account's galaxies and its profile's
// Commanders, so it invalidates both.
import {
  BeginExpeditionResponseSchema,
  CreateInviteResponseSchema,
  ExpeditionRequirementsResponseSchema,
  InviteListResponseSchema,
  InvitePreviewResponseSchema,
  MyGalaxiesResponseSchema,
  type BeginExpeditionResponse,
  type CreateInviteResponse,
  type ExpeditionRequirementsResponse,
  type InviteListResponse,
  type InvitePreviewResponse,
  type MyGalaxiesResponse,
} from '@astral-reach/sim';
import { api } from '../app/api';
import { checkResponse } from '../app/validate';

const invitesUrl = (galaxyId: string) => `galaxies/${encodeURIComponent(galaxyId)}/invites`;

export const expeditionsApi = api.injectEndpoints({
  endpoints: (build) => ({
    myGalaxies: build.query<MyGalaxiesResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('galaxies');
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('Your galaxies', MyGalaxiesResponseSchema, result.data);
      },
      providesTags: ['Galaxies'],
    }),
    expeditionRequirements: build.query<ExpeditionRequirementsResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('expeditions/requirements');
        if (result.error !== undefined) return { error: result.error };
        return checkResponse(
          'The expedition requirements',
          ExpeditionRequirementsResponseSchema,
          result.data,
        );
      },
      // They change with the account's galaxies, its profile (email, Terms) and the clock.
      providesTags: ['Galaxies', 'Profile'],
      keepUnusedDataFor: 0,
    }),
    beginExpedition: build.mutation<BeginExpeditionResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'expeditions', method: 'POST' });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The expedition', BeginExpeditionResponseSchema, result.data);
      },
      invalidatesTags: ['Galaxies', 'Profile'],
    }),
    /** A mutation, not a query: each preview counts as an invite code attempt. */
    previewInvite: build.mutation<InvitePreviewResponse, { readonly code: string }>({
      async queryFn(body, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'expeditions/join/preview', method: 'POST', body });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The invite code', InvitePreviewResponseSchema, result.data);
      },
    }),
    joinByCode: build.mutation<BeginExpeditionResponse, { readonly code: string }>({
      async queryFn(body, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'expeditions/join', method: 'POST', body });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The expedition', BeginExpeditionResponseSchema, result.data);
      },
      invalidatesTags: ['Galaxies', 'Profile'],
    }),
    invites: build.query<InviteListResponse, string>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        const result = await baseQuery(invitesUrl(galaxyId));
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('Your invite codes', InviteListResponseSchema, result.data);
      },
      providesTags: (_result, _error, galaxyId) => [{ type: 'Invites', id: galaxyId }],
    }),
    createInvite: build.mutation<CreateInviteResponse, string>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: invitesUrl(galaxyId), method: 'POST' });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The invite code', CreateInviteResponseSchema, result.data);
      },
      invalidatesTags: (_result, _error, galaxyId) => [{ type: 'Invites', id: galaxyId }],
    }),
    revokeInvite: build.mutation<null, { readonly galaxyId: string; readonly code: string }>({
      async queryFn({ galaxyId, code }, _api, _extra, baseQuery) {
        const result = await baseQuery({
          url: `${invitesUrl(galaxyId)}/${encodeURIComponent(code)}`,
          method: 'DELETE',
        });
        if (result.error !== undefined) return { error: result.error };
        return { data: null };
      },
      invalidatesTags: (_result, _error, { galaxyId }) => [{ type: 'Invites', id: galaxyId }],
    }),
  }),
});

export const {
  useMyGalaxiesQuery,
  useExpeditionRequirementsQuery,
  useBeginExpeditionMutation,
  usePreviewInviteMutation,
  useJoinByCodeMutation,
  useInvitesQuery,
  useCreateInviteMutation,
  useRevokeInviteMutation,
} = expeditionsApi;
