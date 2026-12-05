/**
 * Pure helpers for named saved configurations. The React binding that reads and
 * writes them through `toolDb` is `use-tool-saves.ts`.
 */

export interface SavedConfig<T> {
  id: string;
  name: string;
  value: T;
  /** Epoch ms of the last write. */
  updatedAt: number;
}

export const SAVE_NAME_MAX = 60;

/** Trims and bounds a user-supplied name; blank input becomes `fallback`. */
export function normalizeSaveName(name: string, fallback: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim().slice(0, SAVE_NAME_MAX);
  return trimmed || fallback;
}

/** Most recently written first. Does not mutate the input. */
export function sortSaves<T>(list: readonly SavedConfig<T>[]): SavedConfig<T>[] {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
}

/** Returns a new list with `id` renamed; unchanged when the id is unknown. */
export function renameSave<T>(
  list: readonly SavedConfig<T>[],
  id: string,
  name: string,
  now: number,
): SavedConfig<T>[] {
  return list.map((s) => (s.id === id ? { ...s, name, updatedAt: now } : s));
}

/** Short unique id: time plus randomness. Not a security token. */
export function makeSaveId(now: number, random: () => number = Math.random): string {
  return `${now.toString(36)}${Math.floor(random() * 0x100000000).toString(36)}`;
}
