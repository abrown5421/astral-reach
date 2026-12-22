/** Why a time value was rejected. */
export type TimeErrorCode = 'INVALID_DURATION' | 'INVALID_TIMESTAMP' | 'BEFORE_START';

/** Thrown when a duration or timestamp is invalid. */
export class TimeError extends Error {
  readonly code: TimeErrorCode;

  constructor(code: TimeErrorCode, message: string) {
    super(message);
    this.name = 'TimeError';
    this.code = code;
  }
}
