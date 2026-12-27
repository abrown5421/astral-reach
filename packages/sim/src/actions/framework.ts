// Actions (AR-0041): state changes that aren't player commands, each in its own channel with its
// own registry. They use the same handler shape as commands (AR-0009) and the same runner, so they
// are pure, deterministic and checked the same way, but they never share a registry with player
// commands: an action can't be sent through the command path, and a command can't be sent as an
// action.
//
// Channels:
// - `dev`: debug actions (grant materials, reveal the map, …) for local and test builds, sent
//   through `POST /api/dev/galaxies/:id/actions`. Production never registers them.
// - `system`: account lifecycle changes the API applies itself (AR-0037), never sent over HTTP.
//
// Every applied action reports an event whose kind is its channel (`dev`, `system`), naming the
// action and its payload, ahead of the handler's own events, so its effects show up in reports.
// The event concerns the Commander who sent the action (`actorId`, a dev's own Commander), or no
// one in particular for system actions.

import { z } from 'zod';
import { runHandler, type CommandResult, type HandlerResult } from '../commands/framework.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Rng } from '../rng/index.js';
import { RealTimestampSchema } from '../time/index.js';

export const ActionChannelSchema = z.enum(['dev', 'system']);
export type ActionChannel = z.infer<typeof ActionChannelSchema>;

/** What an action handler is given besides the state and the action. */
export interface ActionContext {
  /** The current real time (epoch ms), passed in by the API. */
  readonly now: number;
  /** This action's own random stream. */
  readonly rng: Rng;
}

/** One action: its schema (an object with a literal `type`) and its pure handler. */
export interface ActionDefinition<
  Type extends string = string,
  Schema extends z.ZodObject = z.ZodObject,
> {
  readonly type: Type;
  readonly schema: Schema;
  readonly handle: (
    state: GalaxyState,
    action: z.output<Schema>,
    context: ActionContext,
  ) => HandlerResult;
}

/** Declares an action. `shape` is the payload; `type` is added as a literal. */
export function defineAction<Type extends string, Shape extends z.ZodRawShape>(
  type: Type,
  shape: Shape,
  handle: (
    state: GalaxyState,
    action: z.output<z.ZodObject<{ type: z.ZodLiteral<Type> } & Shape>>,
    context: ActionContext,
  ) => HandlerResult,
): ActionDefinition<Type, z.ZodObject<{ type: z.ZodLiteral<Type> } & Shape>> {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(type)) {
    throw new Error(`An action type is lowercase words joined by hyphens (got "${type}").`);
  }
  const schema = z.strictObject({ type: z.literal(type), ...shape }) as unknown as z.ZodObject<
    { type: z.ZodLiteral<Type> } & Shape
  >;
  return { type, schema, handle };
}

/** One channel's actions and the discriminated union of their schemas. */
export interface ActionRegistry {
  readonly channel: ActionChannel;
  readonly definitions: Readonly<Record<string, ActionDefinition>>;
  readonly schema: z.ZodType<{ readonly type: string }>;
}

/** Builds a channel's registry. Throws on duplicate types (a programming error, caught by tests). */
export function defineActionRegistry(
  channel: ActionChannel,
  definitions: readonly ActionDefinition[],
): ActionRegistry {
  const byType: Record<string, ActionDefinition> = {};
  for (const definition of definitions) {
    if (Object.hasOwn(byType, definition.type)) {
      throw new Error(`Action "${definition.type}" is registered twice in ${channel}.`);
    }
    byType[definition.type] = definition;
  }
  const schemas = definitions.map((d) => d.schema);
  const schema = (schemas.length === 0
    ? z.never()
    : z.discriminatedUnion(
        'type',
        schemas as unknown as [z.ZodObject, ...z.ZodObject[]],
      )) as unknown as z.ZodType<{ readonly type: string }>;
  return Object.freeze({ channel, definitions: Object.freeze(byType), schema });
}

/**
 * Validates a raw action and applies it, like `applyCommand` for commands: the new state and
 * events, or a typed rejection (the caller keeps its state). The channel's event comes first.
 */
export function applyAction(
  registry: ActionRegistry,
  state: GalaxyState,
  rawAction: unknown,
  context: { readonly now: number; readonly actorId?: string | null },
): CommandResult {
  if (!RealTimestampSchema.safeParse(context.now).success) {
    return {
      ok: false,
      rejection: { code: 'INVALID_CONTEXT', message: 'now must be integer epoch ms.' },
    };
  }
  if (context.now < state.advancedTo) {
    return {
      ok: false,
      rejection: {
        code: 'INVALID_CONTEXT',
        message: `now (${context.now}) is before the state's time (${state.advancedTo}).`,
      },
    };
  }
  const type =
    typeof rawAction === 'object' && rawAction !== null && 'type' in rawAction
      ? rawAction.type
      : undefined;
  if (typeof type !== 'string' || !Object.hasOwn(registry.definitions, type)) {
    return {
      ok: false,
      rejection: {
        code: 'UNKNOWN_COMMAND',
        message: `Unknown ${registry.channel} action ${JSON.stringify(type)}.`,
      },
    };
  }
  const definition = registry.definitions[type] as ActionDefinition;
  const parsed = definition.schema.safeParse(rawAction);
  if (!parsed.success) {
    return {
      ok: false,
      rejection: {
        code: 'VALIDATION',
        message: `Invalid ${type} action.`,
        issues: parsed.error.issues,
      },
    };
  }
  const payload = Object.fromEntries(
    Object.entries(parsed.data as Record<string, unknown>).filter(([key]) => key !== 'type'),
  );
  return runHandler(state, {
    label: `${registry.channel} action ${type}`,
    stream: `${registry.channel}-action`,
    now: context.now,
    defaultCommanderId: null,
    leadingEvents: [
      {
        kind: registry.channel,
        data: { action: type, payload },
        commanderId: context.actorId ?? null,
      },
    ],
    invoke: (input, rng) => definition.handle(input, parsed.data, { now: context.now, rng }),
  });
}

/**
 * An action's fields as JSON Schema (AR-0061): the debug panel builds its forms from this, so a new
 * dev action gets a form without web changes.
 */
export function actionJsonSchema(definition: ActionDefinition): Record<string, unknown> {
  return z.toJSONSchema(definition.schema, { unrepresentable: 'any' }) as Record<string, unknown>;
}
