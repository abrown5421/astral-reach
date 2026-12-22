// The command endpoint's contract (AR-0020): `POST /galaxies/:galaxyId/commands` takes a command
// (validated by the server's command registry) and answers with the acting Commander's view and
// the events they may perceive. Rejections use the error response (contract/errors.ts).

import { z } from 'zod';
import { CommanderViewEnvelopeSchema, VisibleEventsSchema } from './view.js';

/** The header that names the acting Commander in local and test builds, until auth (E03). */
export const DEV_COMMANDER_HEADER = 'X-Dev-Commander';

/** A Commander ID as the dev header carries it: letters, digits and hyphens. */
export const DevCommanderIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);

/**
 * A successful command. `view.parts` depends on the server's registered view parts; check a part
 * with its own schema (e.g. `GalaxyInfoPartSchema`).
 */
export const CommandResponseSchema = z.strictObject({
  view: CommanderViewEnvelopeSchema.extend({ parts: z.record(z.string(), z.unknown()) }).strict(),
  events: VisibleEventsSchema,
});
export type CommandResponse = z.infer<typeof CommandResponseSchema>;
