// Test helper: a copy of an object without one key, e.g. a document in an older format that
// lacked a field. (Destructuring the key away leaves an unused variable, which lint refuses.)

export function withoutKey<T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)) as Omit<T, K>;
}
