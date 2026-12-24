// The command framework (CLAUDE.md architecture rules 2 and 3). Game state changes only through
// commands: Zod-validated objects with a `type`, each handled by a pure function. The API calls
// advanceTo(now) first (AR-0010), then applyCommand.
//
// Each accepted command takes one galaxy sequence number. Its RNG stream is derived from the
// galaxy seed and that number with the galaxy's pinned generator (AR-0006), so the same state,
// command and context always give the same result.

import { z } from 'zod';
import { CommanderIdSchema, GalaxyStateSchema, type GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import type { Rng } from '../rng/index.js';
import { gameDateAt, RealTimestampSchema } from '../time/index.js';
import { deepFreeze } from '../util/freeze.js';
import { GameEventSchema, type EventInput, type GameEvent } from './events.js';

/** What a handler is given besides the state and command. */
export interface CommandContext {
  /** The current real time (epoch ms), passed in by the API. */
  readonly now: number;
  /** The Commander issuing the command. */
  readonly commanderId: string;
  /** This command's own random stream. */
  readonly rng: Rng;
}

/** Why a command was rejected. Rejections are data, not exceptions, so the API can return them. */
export const RejectionCodeSchema = z.enum([
  'VALIDATION',
  'UNKNOWN_COMMAND',
  'INVALID_CONTEXT',
  'NOT_ALLOWED',
  'NOT_FOUND',
  'CONFLICT',
  'HANDLER_ERROR',
]);
export type RejectionCode = z.infer<typeof RejectionCodeSchema>;

export interface Rejection {
  readonly code: RejectionCode;
  readonly message: string;
  readonly issues?: readonly z.core.$ZodIssue[];
}

/** A handler's success: the new state and the events to report. */
export interface HandlerSuccess {
  readonly state: GalaxyState;
  readonly events: readonly EventInput[];
}

/** Builds a rejection inside a handler: `return reject('NOT_FOUND', 'No such fleet.')`. */
export function reject(code: RejectionCode, message: string): { readonly rejected: Rejection } {
  return { rejected: { code, message } };
}

export type HandlerResult = HandlerSuccess | { readonly rejected: Rejection };

/** One command: its schema (an object with a literal `type`) and its pure handler. */
export interface CommandDefinition<
  Type extends string = string,
  Schema extends z.ZodObject = z.ZodObject,
> {
  readonly type: Type;
  readonly schema: Schema;
  readonly handle: (
    state: GalaxyState,
    command: z.output<Schema>,
    context: CommandContext,
  ) => HandlerResult;
}

/**
 * Declares a command. `shape` is the payload; `type` is added as a literal, so the registry's
 * schema is a discriminated union on `type`.
 */
export function defineCommand<Type extends string, Shape extends z.ZodRawShape>(
  type: Type,
  shape: Shape,
  handle: (
    state: GalaxyState,
    command: z.output<z.ZodObject<{ type: z.ZodLiteral<Type> } & Shape>>,
    context: CommandContext,
  ) => HandlerResult,
): CommandDefinition<Type, z.ZodObject<{ type: z.ZodLiteral<Type> } & Shape>> {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(type)) {
    throw new Error(`A command type is lowercase words joined by hyphens (got "${type}").`);
  }
  const schema = z.strictObject({ type: z.literal(type), ...shape }) as unknown as z.ZodObject<
    { type: z.ZodLiteral<Type> } & Shape
  >;
  return { type, schema, handle };
}

/** A set of commands and the discriminated union of their schemas. */
export interface CommandRegistry<
  Defs extends readonly CommandDefinition[] = readonly CommandDefinition[],
> {
  readonly definitions: Readonly<Record<string, CommandDefinition>>;
  /** The schema of any command in the registry. */
  readonly schema: z.ZodType<z.output<Defs[number]['schema']>>;
}

/** The type of any command in a registry, from its schemas (`z.infer`). */
export type CommandOf<R extends CommandRegistry> = z.output<R['schema']>;

/** Builds a command registry. Throws on duplicate types (a programming error, caught by tests). */
export function defineCommandRegistry<const Defs extends readonly CommandDefinition[]>(
  definitions: Defs,
): CommandRegistry<Defs> {
  const byType: Record<string, CommandDefinition> = {};
  for (const definition of definitions) {
    if (Object.hasOwn(byType, definition.type)) {
      throw new Error(`Command "${definition.type}" is registered twice.`);
    }
    byType[definition.type] = definition;
  }
  const schemas = definitions.map((d) => d.schema);
  const schema = (
    schemas.length === 0
      ? z.never()
      : z.discriminatedUnion('type', schemas as unknown as [z.ZodObject, ...z.ZodObject[]])
  ) as z.ZodType<z.output<Defs[number]['schema']>>;
  return Object.freeze({ definitions: Object.freeze(byType), schema });
}

/** The result of {@link applyCommand}. */
export type CommandResult =
  | { readonly ok: true; readonly state: GalaxyState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly rejection: Rejection };

const rejected = (
  code: RejectionCode,
  message: string,
  issues?: readonly z.core.$ZodIssue[],
): CommandResult => ({
  ok: false,
  rejection: issues ? { code, message, issues } : { code, message },
});

/**
 * Validates a raw command, runs its handler and returns the new state and events, or a typed
 * rejection. The input state is never changed (it is frozen while the handler runs); on rejection
 * the caller keeps the state it had.
 */
export function applyCommand(
  registry: CommandRegistry,
  state: GalaxyState,
  rawCommand: unknown,
  context: { readonly now: number; readonly commanderId: string },
): CommandResult {
  if (
    !RealTimestampSchema.safeParse(context.now).success ||
    !CommanderIdSchema.safeParse(context.commanderId).success
  ) {
    return rejected('INVALID_CONTEXT', 'The context needs integer epoch ms and a Commander ID.');
  }
  if (context.now < state.advancedTo) {
    return rejected(
      'INVALID_CONTEXT',
      `now (${context.now}) is before the state's time (${state.advancedTo}).`,
    );
  }

  const type =
    typeof rawCommand === 'object' && rawCommand !== null && 'type' in rawCommand
      ? rawCommand.type
      : undefined;
  if (typeof type !== 'string' || !Object.hasOwn(registry.definitions, type)) {
    return rejected('UNKNOWN_COMMAND', `Unknown command type ${JSON.stringify(type)}.`);
  }
  const definition = registry.definitions[type] as CommandDefinition;
  const parsed = definition.schema.safeParse(rawCommand);
  if (!parsed.success) {
    return rejected('VALIDATION', `Invalid ${type} command.`, parsed.error.issues);
  }

  return runHandler(state, {
    label: type,
    stream: 'command',
    now: context.now,
    defaultCommanderId: context.commanderId,
    invoke: (input, rng) =>
      definition.handle(input, parsed.data, {
        now: context.now,
        commanderId: context.commanderId,
        rng,
      }),
  });
}

/** How {@link runHandler} runs one validated command or action. */
export interface HandlerRun {
  /** Names the command or action in error messages. */
  readonly label: string;
  /** The RNG stream's name: `command` for commands; each action channel has its own. */
  readonly stream: string;
  readonly now: number;
  /** The Commander an event concerns when its handler doesn't say (null: no one in particular). */
  readonly defaultCommanderId: string | null;
  /** Calls the handler with the frozen input state and this call's random stream. */
  readonly invoke: (input: GalaxyState, rng: Rng) => HandlerResult;
  /** Events reported before the handler's own (actions add their channel's event). */
  readonly leadingEvents?: readonly EventInput[];
}

/**
 * Runs a validated handler (commands and actions, AR-0041): it takes one galaxy sequence number
 * and a random stream derived from the seed, that stream name and the number; the input is
 * frozen; the result's state and events are checked. The caller keeps its state on rejection.
 */
export function runHandler(state: GalaxyState, run: HandlerRun): CommandResult {
  const { label, now } = run;
  const generator = GENERATORS.generatorFor(state.generatorVersion);
  if (!generator.ok) return rejected('HANDLER_ERROR', generator.error.message);
  const sequence = state.sequence;
  const rng = generator.generator.rng(
    generator.generator.seeds.stream(state.seed, run.stream, String(sequence)),
  );

  deepFreeze(state);
  const input: GalaxyState = deepFreeze({ ...state, sequence: sequence + 1 });
  let result: HandlerResult;
  try {
    result = run.invoke(input, rng);
  } catch (error) {
    return rejected(
      'HANDLER_ERROR',
      `The ${label} handler failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if ('rejected' in result) {
    return { ok: false, rejection: result.rejected };
  }

  const checked = GalaxyStateSchema.safeParse(result.state);
  if (!checked.success) {
    return rejected(
      'HANDLER_ERROR',
      `The ${label} handler returned an invalid state.`,
      checked.error.issues,
    );
  }
  const gameDate = gameDateAt(state.createdAt, now);
  const events: GameEvent[] = [];
  for (const event of [...(run.leadingEvents ?? []), ...result.events]) {
    const full = GameEventSchema.safeParse({
      kind: event.kind,
      data: event.data ?? null,
      at: now,
      gameDate,
      commanderId: event.commanderId === undefined ? run.defaultCommanderId : event.commanderId,
    });
    if (!full.success) {
      return rejected(
        'HANDLER_ERROR',
        `The ${label} handler emitted an invalid event.`,
        full.error.issues,
      );
    }
    events.push(full.data);
  }
  return { ok: true, state: result.state, events };
}
