/**
 * Pure dirty-check for tool state. A tool is "dirty" when any top-level field
 * differs from its defaults; the hook is `use-tool-reset.ts`.
 */

/** Shallow equality on own keys. Nested objects compare by identity, so a
 *  tool keeping nested state should write it as a fresh object on change. */
export function isShallowDirty<T extends object>(value: T, defaults: T): boolean {
  const keys = new Set([...Object.keys(value), ...Object.keys(defaults)]);
  for (const k of keys) {
    if (!Object.is((value as Record<string, unknown>)[k], (defaults as Record<string, unknown>)[k])) {
      return true;
    }
  }
  return false;
}
