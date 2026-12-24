// The Commander view (AR-0019, AR-0052): checked against its schema in development builds.
import { CommanderViewBodySchema } from '@astral-reach/sim';
import type { z } from 'zod';
import { api } from '../app/api';
import { checkResponse } from '../app/validate';

export type CommanderViewBody = z.output<typeof CommanderViewBodySchema>;

export const viewApi = api.injectEndpoints({
  endpoints: (build) => ({
    commanderView: build.query<CommanderViewBody, string>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        const result = await baseQuery(`galaxies/${encodeURIComponent(galaxyId)}/view`);
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The Commander view', CommanderViewBodySchema, result.data);
      },
    }),
  }),
});

export const { useCommanderViewQuery } = viewApi;
