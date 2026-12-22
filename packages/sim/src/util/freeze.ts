/**
 * Freezes a plain-data value and everything inside it. Already-frozen parts are skipped, so states
 * that share structure with a frozen earlier state only pay for their new parts.
 */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
