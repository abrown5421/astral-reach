// IDs shared by the galaxy state and the schemas it stores (events, AR-0098). A leaf module: it
// imports only Zod, so the event schema can use it without an import cycle.

import { z } from 'zod';

/** A Commander's ID (assigned by the API from the account; its shape is E03's). */
export const CommanderIdSchema = z.string().min(1);
export type CommanderId = z.infer<typeof CommanderIdSchema>;
