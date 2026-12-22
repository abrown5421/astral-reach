// The API's logger (AR-0018): one JSON object per line on stdout, which Render collects. In-house,
// no logging package. Everything logged passes through `redact` first, so tokens, cookies,
// passwords, keys and connection-string credentials never reach the logs.

import { readSystemClock } from '../clock.js';
import { redact } from './redact.js';

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

/** Extra structured fields on a log line. An `error` field is serialized with name and stack. */
export type LogFields = Readonly<Record<string, unknown>>;

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  /** A logger that adds `fields` (such as the request ID) to every line. */
  child(fields: LogFields): Logger;
}

export interface LoggerOptions {
  /** Lines below this level are dropped. */
  readonly level: LogLevel;
  /** Where each JSON line goes. Defaults to stdout. */
  readonly write?: (line: string) => void;
  /** Real time for the `time` field (logs use the system clock, not the dev clock). */
  readonly now?: () => number;
}

const RANK: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export function createLogger(options: LoggerOptions, bound: LogFields = {}): Logger {
  const write = options.write ?? ((line: string) => process.stdout.write(`${line}\n`));
  const now = options.now ?? readSystemClock;
  const threshold = RANK[options.level];

  const emit = (level: LogLevel, message: string, fields: LogFields = {}) => {
    if (RANK[level] < threshold) return;
    const entry = redact({
      time: new Date(now()).toISOString(),
      level,
      msg: message,
      ...bound,
      ...fields,
    });
    let line: string;
    try {
      line = JSON.stringify(entry);
    } catch {
      line = JSON.stringify({
        time: new Date(now()).toISOString(),
        level,
        msg: message,
        unserializable: true,
      });
    }
    write(line);
  };

  return {
    debug: (message, fields) => emit('debug', message, fields),
    info: (message, fields) => emit('info', message, fields),
    warn: (message, fields) => emit('warn', message, fields),
    error: (message, fields) => emit('error', message, fields),
    child: (fields) => createLogger(options, { ...bound, ...fields }),
  };
}

/** A logger that keeps entries in memory, for tests. */
export interface MemoryLogger extends Logger {
  readonly entries: readonly Record<string, unknown>[];
}

export function createMemoryLogger(level: LogLevel = 'debug'): MemoryLogger {
  const entries: Record<string, unknown>[] = [];
  const logger = createLogger({
    level,
    write: (line) => entries.push(JSON.parse(line) as Record<string, unknown>),
  });
  return Object.assign(logger, { entries });
}
