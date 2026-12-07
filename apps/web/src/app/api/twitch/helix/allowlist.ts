/**
 * Allow-list for the Helix proxy (plan D-06). Pure: `validate` takes the
 * endpoint name and the query string WITHOUT `endpoint=`, and returns the
 * normalized pairs to send upstream plus the cache TTL, or a bad_request reason.
 * Anything not listed here is refused and never reaches Twitch.
 */

export type HelixEndpoint =
  | "streams"
  | "users"
  | "games"
  | "games/top"
  | "search/channels"
  | "search/categories"
  | "channels"
  | "channels/followers"
  | "videos"
  | "clips"
  | "schedule"

export type HelixValid = {
  ok: true
  endpoint: HelixEndpoint
  /** Upstream path under https://api.twitch.tv/helix/ (same as the endpoint name). */
  path: string
  /** Normalized, sorted pairs: the cache key and the upstream query both come from here. */
  query: Array<[string, string]>
  /** Seconds the answer may be cached. */
  ttl: number
  /** "total": only `total` leaves the server (follower lists never do). */
  reduce?: "total"
}

export type HelixInvalid = { ok: false; reason: string }

type Shape = "login" | "id" | "clipId" | "cursor" | "language" | "datetime" | "bool" | "text100" | "videoType"

type ParamRule = {
  shape: Shape
  /** Up to this many repeated or comma-separated values; absent means exactly one. */
  max?: number
  /** For `first`-like integers. */
  range?: [number, number]
}

type EndpointSpec = {
  ttl: number
  params: Record<string, ParamRule>
  /** At least one of these must be present. */
  anyOf?: string[]
  /** Exactly one of these must be present. */
  oneOf?: string[]
  required?: string[]
  reduce?: "total"
  /** Forced values, overriding whatever the caller sent. */
  force?: Record<string, string>
}

const first = (max: number): ParamRule => ({ shape: "id", range: [1, max] })
const cursor: ParamRule = { shape: "cursor" }

const SPECS: Record<HelixEndpoint, EndpointSpec> = {
  streams: {
    ttl: 30,
    params: {
      user_login: { shape: "login", max: 100 },
      user_id: { shape: "id", max: 100 },
      game_id: { shape: "id", max: 100 },
      language: { shape: "language", max: 100 },
      first: first(100),
      after: cursor,
    },
  },
  users: {
    ttl: 600,
    params: { id: { shape: "id", max: 100 }, login: { shape: "login", max: 100 } },
    anyOf: ["id", "login"],
  },
  games: { ttl: 600, params: { id: { shape: "id", max: 100 } }, required: ["id"] },
  "games/top": { ttl: 120, params: { first: first(100), after: cursor } },
  "search/channels": {
    ttl: 60,
    params: { query: { shape: "text100" }, first: first(20), live_only: { shape: "bool" }, after: cursor },
    required: ["query"],
  },
  "search/categories": {
    ttl: 60,
    params: { query: { shape: "text100" }, first: first(20), after: cursor },
    required: ["query"],
  },
  channels: { ttl: 600, params: { broadcaster_id: { shape: "id", max: 100 } }, required: ["broadcaster_id"] },
  "channels/followers": {
    ttl: 600,
    // `first` is accepted only so a caller sending the usual page size is not refused;
    // it is always sent upstream as 1 because only `total` is kept.
    params: { broadcaster_id: { shape: "id" }, first: first(100) },
    required: ["broadcaster_id"],
    reduce: "total",
    force: { first: "1" },
  },
  videos: {
    ttl: 300,
    params: {
      id: { shape: "id", max: 100 },
      user_id: { shape: "id" },
      type: { shape: "videoType" },
      first: first(100),
      after: cursor,
    },
    oneOf: ["id", "user_id"],
  },
  clips: {
    ttl: 300,
    params: {
      // Clip ids are slugs ("VibrantNimbleWaterYee-aH3xBYrZGykbjCwi"), not numbers.
      id: { shape: "clipId", max: 100 },
      broadcaster_id: { shape: "id" },
      game_id: { shape: "id" },
      first: first(100),
      after: cursor,
      started_at: { shape: "datetime" },
      ended_at: { shape: "datetime" },
    },
    oneOf: ["id", "broadcaster_id", "game_id"],
  },
  // D-45: one broadcaster's schedule. Helix answers 404 for a channel without one;
  // the route turns that into an empty segment list.
  schedule: {
    ttl: 900,
    params: { broadcaster_id: { shape: "id" }, first: first(10) },
    required: ["broadcaster_id"],
  },
}

export const HELIX_ENDPOINTS = Object.keys(SPECS) as HelixEndpoint[]

const LOGIN = /^[A-Za-z0-9_]{1,25}$/
const ID = /^\d{1,12}$/
const CLIP_ID = /^[A-Za-z0-9_-]{1,100}$/
const CURSOR = /^[A-Za-z0-9_-]{1,512}={0,2}$/
const LANGUAGE = /^(?:[a-z]{2}|other)$/
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/
const VIDEO_TYPES = new Set(["archive", "all", "highlight", "upload"])

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i)
    if (c < 0x20 || c === 0x7f) return true
  }
  return false
}

function checkValue(rule: ParamRule, value: string): boolean {
  if (rule.range) {
    if (!/^\d{1,3}$/.test(value)) return false
    const n = Number(value)
    return n >= rule.range[0] && n <= rule.range[1]
  }
  switch (rule.shape) {
    case "login":
      return LOGIN.test(value)
    case "id":
      return ID.test(value)
    case "clipId":
      return CLIP_ID.test(value)
    case "cursor":
      return CURSOR.test(value)
    case "language":
      return LANGUAGE.test(value)
    case "datetime":
      return DATETIME.test(value) && !Number.isNaN(Date.parse(value))
    case "bool":
      return value === "true" || value === "false"
    case "text100":
      return value.trim().length >= 1 && value.length <= 100 && !hasControlChars(value)
    case "videoType":
      return VIDEO_TYPES.has(value)
  }
}

function bad(reason: string): HelixInvalid {
  return { ok: false, reason }
}

export function validate(endpoint: string | null | undefined, params: URLSearchParams): HelixValid | HelixInvalid {
  if (!endpoint || !Object.prototype.hasOwnProperty.call(SPECS, endpoint)) return bad("unknown endpoint")
  const name = endpoint as HelixEndpoint
  const spec = SPECS[name]

  const query: Array<[string, string]> = []
  const seen = new Set<string>()
  for (const key of new Set(params.keys())) {
    const rule = Object.prototype.hasOwnProperty.call(spec.params, key) ? spec.params[key] : undefined
    if (!rule) return bad(`unknown param ${key}`)
    // Repeated keys and comma-separated lists are the same thing: a list.
    const raw = params.getAll(key)
    const values = rule.max ? raw.flatMap((v) => v.split(",")) : raw
    if (!rule.max && values.length !== 1) return bad(`param ${key} must appear once`)
    if (rule.max && values.length > rule.max) return bad(`too many ${key} values`)
    for (const v of values) {
      if (!checkValue(rule, v)) return bad(`bad ${key}`)
    }
    seen.add(key)
    for (const v of rule.max ? [...new Set(values)] : values) query.push([key, v])
  }

  for (const key of spec.required ?? []) if (!seen.has(key)) return bad(`missing ${key}`)
  if (spec.anyOf && !spec.anyOf.some((k) => seen.has(k))) return bad(`needs one of ${spec.anyOf.join(", ")}`)
  if (spec.oneOf && spec.oneOf.filter((k) => seen.has(k)).length !== 1) {
    return bad(`needs exactly one of ${spec.oneOf.join(", ")}`)
  }
  if (name === "clips" && seen.has("ended_at") && !seen.has("started_at")) return bad("ended_at needs started_at")

  for (const [key, value] of Object.entries(spec.force ?? {})) {
    const at = query.findIndex(([k]) => k === key)
    if (at >= 0) query[at] = [key, value]
    else query.push([key, value])
  }

  query.sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) : a[0] < b[0] ? -1 : 1))
  return { ok: true, endpoint: name, path: name, query, ttl: spec.ttl, ...(spec.reduce ? { reduce: spec.reduce } : {}) }
}

/** Cache key: endpoint plus the sorted normalized pairs. */
export function cacheKey(v: HelixValid): string {
  return `${v.endpoint}?${v.query.map(([k, val]) => `${k}=${val}`).join("&")}`
}
