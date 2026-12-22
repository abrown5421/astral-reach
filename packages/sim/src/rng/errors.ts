/** Why an {@link Rng} call was rejected. */
export type RngErrorCode =
  | 'INVALID_SEED'
  | 'EMPTY_ARRAY'
  | 'INVALID_RANGE'
  | 'INVALID_PROBABILITY'
  | 'INVALID_WEIGHT'
  | 'ZERO_TOTAL_WEIGHT';

/** Thrown when an {@link Rng} method or {@link createRng} receives invalid input. */
export class RngError extends Error {
  readonly code: RngErrorCode;

  constructor(code: RngErrorCode, message: string) {
    super(message);
    this.name = 'RngError';
    this.code = code;
  }
}
