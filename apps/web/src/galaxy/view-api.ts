// The Commander view (AR-0019, AR-0052, AR-0056) and the command path (AR-0020). `GET /view`
// answers `{ view }`; the app keeps the browser's clock at arrival (`receivedAt`) with it, so
// clocks and timers can count on server time (the view's `computedAt`) plus time passed since.
// A command answers with the new view and its events: the view replaces the cached one and the
// events go to the feed.
import {
  CommandResponseSchema,
  ViewResponseSchema,
  type CommanderViewBody,
  type GameEvent,
} from '@astral-reach/sim';
import { api } from '../app/api';
import { checkResponse } from '../app/validate';
import { eventsReceived } from './feed';

export interface LoadedView {
  readonly view: CommanderViewBody;
  /** The browser's clock when the view arrived. */
  readonly receivedAt: number;
}

/** A command as the API takes it: its `type` and its fields. */
export interface CommandInput {
  readonly type: string;
  readonly [field: string]: unknown;
}

export const viewApi = api.injectEndpoints({
  endpoints: (build) => ({
    commanderView: build.query<LoadedView, string>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        const result = await baseQuery(`galaxies/${encodeURIComponent(galaxyId)}/view`);
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The Commander view', ViewResponseSchema, result.data);
        if ('error' in checked) return checked;
        return { data: { view: checked.data.view, receivedAt: Date.now() } };
      },
      // The debug panel (AR-0061) invalidates it after moving the clock or resetting the galaxy.
      providesTags: (_result, _error, galaxyId) => [{ type: 'View', id: galaxyId }, 'View'],
    }),
    sendCommand: build.mutation<
      { view: CommanderViewBody; events: GameEvent[] },
      { galaxyId: string; command: CommandInput }
    >({
      async queryFn({ galaxyId, command }, { dispatch }, _extra, baseQuery) {
        const result = await baseQuery({
          url: `galaxies/${encodeURIComponent(galaxyId)}/commands`,
          method: 'POST',
          body: command,
        });
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The command answer', CommandResponseSchema, result.data);
        if ('error' in checked) return checked;
        const { view, events } = checked.data;
        dispatch(
          viewApi.util.upsertQueryData('commanderView', galaxyId, {
            view,
            receivedAt: Date.now(),
          }),
        );
        dispatch(eventsReceived({ galaxyId, events }));
        return { data: { view, events } };
      },
    }),
  }),
});

export const { useCommanderViewQuery, useSendCommandMutation } = viewApi;
export type { CommanderViewBody };
