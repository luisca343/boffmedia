/** Limits and cache lifetimes shared by the MewTube / MewTwitch server code. */

export const MEDIA_LIMITS = {
  follows: 500,
  saved: 1000,
  history: 1000,
  import: 100,
  /** Videos per server rail. */
  railSize: 24,
  /** Schedule lookups per wall refresh (Helix has no batch endpoint for it). */
  scheduleLookups: 25,
  /** Ids per Helix call (streams, users). */
  helixBatch: 100,
  /** Ids per YouTube list call. */
  youtubeBatch: 50,
} as const;

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

export const MEDIA_TTL_MS = {
  wall: 60 * SECOND,
  rails: 10 * MINUTE,
  creators: 10 * MINUTE,
  twitchUsers: 60 * MINUTE,
  schedule: 15 * MINUTE,
  ranking: 10 * MINUTE,
  /** How long past expiry a value may still be served when the upstream fails. */
  staleOnError: 10 * MINUTE,
} as const;

/** Upper bound of keys per TtlCache. */
export const MEDIA_CACHE_MAX_KEYS = 500;

/** Provider a MediaUpstreamError came from. */
export type MediaUpstream = 'youtube' | 'twitch';

/** Weekly ranking (A-11): window, privacy thresholds and size. */
export const MEDIA_RANKING = {
  windowDays: 7,
  /** Distinct players an item needs to count. */
  minViewers: 2,
  /** Qualifying items needed before the rail exists at all. */
  minItems: 3,
  size: 20,
} as const;

/** Resume window of "Seguir viendo", in percent of the duration (A-10). */
export const MEDIA_RESUME_PERCENT = { min: 5, max: 95 } as const;

/** Import timestamps older than this are clamped to it. */
export const MEDIA_IMPORT_MAX_AGE_DAYS = 365;
