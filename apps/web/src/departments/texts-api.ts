// Long text (AR-0066, AR-0108): a text a player opens, such as a head's bio, fetched by its slot
// (`<text type>:<subject ID>`) from `GET /api/galaxies/:galaxyId/texts/:slot`. Written once per
// galaxy and shared by every Commander, so it's cached as long as the app runs.
import { TextResponseSchema, type TextResponse } from '@astral-reach/sim';
import { api } from '../app/api';
import { checkResponse } from '../app/validate';

export const textsApi = api.injectEndpoints({
  endpoints: (build) => ({
    longText: build.query<TextResponse['text'], { galaxyId: string; slot: string }>({
      async queryFn({ galaxyId, slot }, _api, _extra, baseQuery) {
        const result = await baseQuery(
          `galaxies/${encodeURIComponent(galaxyId)}/texts/${encodeURIComponent(slot)}`,
        );
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The text', TextResponseSchema, result.data);
        if ('error' in checked) return checked;
        return { data: checked.data.text };
      },
      keepUnusedDataFor: 60 * 60,
    }),
  }),
});

export const { useLongTextQuery } = textsApi;
