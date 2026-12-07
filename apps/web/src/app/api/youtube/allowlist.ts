/**
 * Per-resource parameter allow-list for the YouTube proxy (plan D-07). Pure:
 * `validateYoutube` takes the resource and the query string WITHOUT `resource=`
 * and returns the normalized upstream pairs (with safeSearch / textFormat
 * forced) plus cache and quota info, or a bad_request reason. It is a superset
 * of what the current MewTube screens send. Anything else never reaches Google.
 */

export type YoutubeResource = "videos" | "search" | "channels" | "playlists" | "playlistItems" | "commentThreads"

export type YoutubeValid = {
  ok: true
  resource: YoutubeResource
  /** Normalized pairs to send upstream (the API key is added by the route). */
  query: Array<[string, string]>
  /** Seconds the answer may be reused. */
  revalidate: number
  /** YouTube quota units this call costs (search is 100, the rest 1). */
  cost: number
}

export type YoutubeInvalid = { ok: false; reason: string }

type Shape = "text100" | "videoId" | "channelId" | "playlistId" | "region" | "category" | "token" | "lang" | "relevanceLang" | "chart" | "order"

type ParamRule = {
  /** Comma-separated values drawn from this set (the `part` and `type` params). */
  oneOfSet?: ReadonlySet<string>
  shape?: Shape
  /** Up to this many comma-separated values of `shape`. */
  max?: number
  /** Integer range for `maxResults`. */
  range?: [number, number]
}

type Spec = {
  params: Record<string, ParamRule>
  required: string[]
  /** At least one of these must be present. */
  anyOf?: string[]
  force?: Record<string, string>
}

const set = (...v: string[]): ReadonlySet<string> => new Set(v)
const maxResults = (max: number): ParamRule => ({ range: [1, max] })
const token: ParamRule = { shape: "token" }
const hl: ParamRule = { shape: "lang" }

const SPECS: Record<YoutubeResource, Spec> = {
  videos: {
    params: {
      part: { oneOfSet: set("snippet", "statistics", "contentDetails") },
      id: { shape: "videoId", max: 50 },
      chart: { shape: "chart" },
      regionCode: { shape: "region" },
      videoCategoryId: { shape: "category" },
      maxResults: maxResults(50),
      pageToken: token,
      hl,
    },
    required: ["part"],
    anyOf: ["id", "chart"],
  },
  search: {
    params: {
      part: { oneOfSet: set("snippet") },
      q: { shape: "text100" },
      type: { oneOfSet: set("video", "channel", "playlist") },
      maxResults: maxResults(25),
      pageToken: token,
      regionCode: { shape: "region" },
      relevanceLanguage: { shape: "relevanceLang" },
    },
    required: ["part", "q"],
    force: { safeSearch: "moderate" },
  },
  channels: {
    params: {
      part: { oneOfSet: set("snippet", "statistics", "brandingSettings", "contentDetails") },
      id: { shape: "channelId", max: 50 },
      hl,
    },
    required: ["part", "id"],
  },
  playlists: {
    params: {
      part: { oneOfSet: set("snippet", "contentDetails") },
      id: { shape: "playlistId", max: 50 },
      hl,
    },
    required: ["part", "id"],
  },
  playlistItems: {
    params: {
      part: { oneOfSet: set("snippet", "contentDetails") },
      playlistId: { shape: "playlistId" },
      maxResults: maxResults(50),
      pageToken: token,
    },
    required: ["part", "playlistId"],
  },
  commentThreads: {
    params: {
      part: { oneOfSet: set("snippet") },
      videoId: { shape: "videoId" },
      maxResults: maxResults(100),
      order: { shape: "order" },
      pageToken: token,
    },
    required: ["part", "videoId"],
    force: { textFormat: "plainText" },
  },
}

export const YOUTUBE_RESOURCES = Object.keys(SPECS) as YoutubeResource[]

const PATTERNS: Record<Exclude<Shape, "text100" | "chart" | "order">, RegExp> = {
  videoId: /^[A-Za-z0-9_-]{11}$/,
  channelId: /^UC[A-Za-z0-9_-]{22}$/,
  playlistId: /^[A-Za-z0-9_-]{10,64}$/,
  region: /^[A-Z]{2}$/,
  category: /^\d{1,3}$/,
  token: /^[A-Za-z0-9_-]{1,200}$/,
  lang: /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/,
  relevanceLang: /^[a-z]{2}(?:-[A-Za-z]{2,4})?$/,
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i)
    if (c < 0x20 || c === 0x7f) return true
  }
  return false
}

function checkShape(shape: Shape, value: string): boolean {
  switch (shape) {
    case "text100":
      return value.trim().length >= 1 && value.length <= 100 && !hasControlChars(value)
    case "chart":
      return value === "mostPopular"
    case "order":
      return value === "relevance" || value === "time"
    default:
      return PATTERNS[shape].test(value)
  }
}

function bad(reason: string): YoutubeInvalid {
  return { ok: false, reason }
}

export function validateYoutube(resource: string | null | undefined, params: URLSearchParams): YoutubeValid | YoutubeInvalid {
  if (!resource || !Object.prototype.hasOwnProperty.call(SPECS, resource)) return bad("unknown resource")
  const name = resource as YoutubeResource
  const spec = SPECS[name]

  const query: Array<[string, string]> = []
  const seen = new Set<string>()
  for (const key of new Set(params.keys())) {
    const rule = Object.prototype.hasOwnProperty.call(spec.params, key) ? spec.params[key] : undefined
    if (!rule) return bad(`unknown param ${key}`)
    const raw = params.getAll(key)
    if (raw.length !== 1) return bad(`param ${key} must appear once`)
    const value = raw[0]

    if (rule.range) {
      if (!/^\d{1,3}$/.test(value) || Number(value) < rule.range[0] || Number(value) > rule.range[1]) {
        return bad(`bad ${key}`)
      }
    } else if (rule.oneOfSet) {
      const parts = value.split(",")
      if (parts.some((p) => !rule.oneOfSet!.has(p))) return bad(`bad ${key}`)
    } else if (rule.shape) {
      const values = rule.max ? value.split(",") : [value]
      if (rule.max && values.length > rule.max) return bad(`too many ${key} values`)
      if (values.some((v) => !checkShape(rule.shape!, v))) return bad(`bad ${key}`)
    }
    seen.add(key)
    query.push([key, value])
  }

  for (const key of spec.required) if (!seen.has(key)) return bad(`missing ${key}`)
  if (spec.anyOf && !spec.anyOf.some((k) => seen.has(k))) return bad(`needs one of ${spec.anyOf.join(", ")}`)

  // Forced values replace anything the caller sent (the allow-list already refused those keys).
  for (const [key, value] of Object.entries(spec.force ?? {})) query.push([key, value])

  const popular = name === "videos" && seen.has("chart")
  return {
    ok: true,
    resource: name,
    query,
    revalidate: name === "search" || popular ? 600 : 300,
    cost: name === "search" ? 100 : 1,
  }
}
