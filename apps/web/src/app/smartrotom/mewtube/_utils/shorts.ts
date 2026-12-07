/**
 * Cortos, the pure part (plan D-52): which videos count as a corto, how the
 * three sources merge, and the stepping rules of the feed. No React, no fetch.
 */

export type ShortsSource = "all" | "server" | "following";

export const SHORTS_SOURCES: readonly ShortsSource[] = [
  "all",
  "server",
  "following",
];

/** A video is a corto when it lasts 60 s or less: duration is the only honest filter (A6). */
export const SHORT_MAX_SECONDS = 60;
/** The most recently followed channels read for Siguiendo. */
export const FOLLOWED_CHANNELS = 10;
/** Uploads read per followed channel (one playlistItems call each). */
export const UPLOADS_PER_CHANNEL = 15;
/** The longest feed shown. */
export const SHORTS_CAP = 60;
/** One wheel step per this many milliseconds. */
export const WHEEL_GAP_MS = 400;
/** "A continuación" lists this many cortos. */
export const UP_NEXT = 4;

export interface Corto {
  id: string;
  title: string;
  channelId: string;
  channelTitle: string;
  /** ISO date. */
  publishedAt: string;
  thumb?: string;
  durationSec: number;
  description?: string;
  /** On a rail of the server: only these say "Corto del servidor". */
  server: boolean;
}

export function isShortDuration(
  seconds: number | undefined,
): seconds is number {
  return (
    seconds !== undefined &&
    Number.isFinite(seconds) &&
    seconds > 0 &&
    seconds <= SHORT_MAX_SECONDS
  );
}

/** The `src` search parameter, anything unknown reading as "all". */
export function parseSource(value: string | null | undefined): ShortsSource {
  return value === "server" || value === "following" ? value : "all";
}

interface RailVideo {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  thumbnailUrl?: string | null;
  durationSec: number;
}

interface RailsLike {
  featured?: RailVideo | null;
  replays: RailVideo[];
  guides: RailVideo[];
  creators: RailVideo[];
}

const time = (iso: string): number => {
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : 0;
};

export const newestFirst = (a: Corto, b: Corto): number =>
  time(b.publishedAt) - time(a.publishedAt);

/** Server-rails items of 60 s or less, each once, newest first. */
export function serverShorts(rails: RailsLike): Corto[] {
  const seen = new Set<string>();
  const out: Corto[] = [];
  const all = [
    ...(rails.featured ? [rails.featured] : []),
    ...rails.replays,
    ...rails.guides,
    ...rails.creators,
  ];
  for (const v of all) {
    if (seen.has(v.videoId) || !isShortDuration(v.durationSec)) continue;
    seen.add(v.videoId);
    out.push({
      id: v.videoId,
      title: v.title,
      channelId: v.channelId,
      channelTitle: v.channelTitle,
      publishedAt: v.publishedAt,
      thumb: v.thumbnailUrl ?? undefined,
      durationSec: v.durationSec,
      server: true,
    });
  }
  return out.sort(newestFirst).slice(0, SHORTS_CAP);
}

/** "Para ti": both lists merged newest first, a video on both counted once as the server's. A merge, not a recommendation. */
export function mergeShorts(...lists: Corto[][]): Corto[] {
  const byId = new Map<string, Corto>();
  for (const item of lists.flat()) {
    const known = byId.get(item.id);
    if (!known || (item.server && !known.server))
      byId.set(item.id, known ? { ...known, ...item, server: true } : item);
  }
  return Array.from(byId.values()).sort(newestFirst).slice(0, SHORTS_CAP);
}

/** The channel ids to read for Siguiendo: the most recently followed first, at most 10. */
export function recentFollowIds(
  follows: Array<{ channelId: string; createdAt?: string }>,
): string[] {
  const sorted = follows
    .map((f, index) => ({ f, index }))
    .sort(
      (a, b) =>
        time(b.f.createdAt ?? "") - time(a.f.createdAt ?? "") ||
        a.index - b.index,
    );
  const ids: string[] = [];
  for (const { f } of sorted) {
    if (!ids.includes(f.channelId)) ids.push(f.channelId);
    if (ids.length === FOLLOWED_CHANNELS) break;
  }
  return ids;
}

/** Position of `id` in the list, 0 when it is not there (the feed opens on the first). */
export function indexOfCorto(
  list: Corto[],
  id: string | null | undefined,
): number {
  if (!id) return 0;
  const i = list.findIndex((c) => c.id === id);
  return i < 0 ? 0 : i;
}

/** Moves by `delta` and stops at either end: the feed does not wrap. */
export function stepIndex(
  index: number,
  delta: number,
  length: number,
): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, index + delta));
}

/** The next cortos after `index`, for "A continuación". */
export function upNext(list: Corto[], index: number, count = UP_NEXT): Corto[] {
  return list.slice(index + 1, index + 1 + count);
}

/** Whether a wheel event may step the feed now: one step per `gap` milliseconds. */
export function wheelAllowed(
  lastStepAt: number | null,
  now: number,
  gap = WHEEL_GAP_MS,
): boolean {
  return lastStepAt === null || now - lastStepAt >= gap;
}

/** The step a key asks for, or 0 for any other key. */
export function keyDelta(key: string): -1 | 0 | 1 {
  if (key === "ArrowDown" || key === "PageDown") return 1;
  if (key === "ArrowUp" || key === "PageUp") return -1;
  return 0;
}

/** The other source offered when one is empty; "all" has none (it already holds both). */
export function otherSource(source: ShortsSource): ShortsSource | null {
  return source === "server"
    ? "following"
    : source === "following"
      ? "server"
      : null;
}
