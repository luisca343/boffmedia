/**
 * Watch history kept on this device (plan D-49). It is what a signed-out visitor
 * and an account without a player get, labelled "Solo en este dispositivo", and
 * what the one-time import reads for a player.
 *
 * It keeps the two keys the first phase already wrote, so nothing a visitor
 * watched before is lost: `youtube-history` (a Video snapshot per entry) and
 * `twitch-history` (a small record per visit, older shapes included). Storage
 * is the only impure part; the parsers are pure and are what the tests drive.
 */

import type { MediaProvider } from "./mediaKeys"

export type HistoryItemKind = "video" | "stream" | "clip"

/** One device visit, reduced to what the account history stores. `watchedAt` is epoch ms. */
export interface DeviceEntry {
  provider: MediaProvider
  itemKind: HistoryItemKind
  itemId: string
  watchedAt: number
}

export const DEVICE_KEYS: Record<MediaProvider, string> = {
  youtube: "youtube-history",
  twitch: "twitch-history",
}

const MAX_DEVICE_ITEMS = 50

const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const TWITCH_LOGIN = /^[a-z0-9_]{1,25}$/
const TWITCH_CLIP_SLUG = /^[A-Za-z0-9_-]{1,100}$/
const TWITCH_VOD_ID = /^[0-9]{1,20}$/

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw => typeof value === "object" && value !== null

function timestampOf(raw: Raw): number {
  const n = raw.timestamp
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0
}

/** The video id across the three shapes a stored YouTube video can have. Empty when none fits. */
function youtubeIdOf(raw: Raw): string {
  if (typeof raw.id === "string") return raw.id
  if (isRaw(raw.id) && typeof raw.id.videoId === "string") return raw.id.videoId
  const snippet = raw.snippet
  if (isRaw(snippet) && isRaw(snippet.resourceId) && typeof snippet.resourceId.videoId === "string") {
    return snippet.resourceId.videoId
  }
  return ""
}

export function parseYoutubeEntry(raw: unknown): DeviceEntry | null {
  if (!isRaw(raw)) return null
  const itemId = youtubeIdOf(raw)
  if (!YOUTUBE_VIDEO_ID.test(itemId)) return null
  return { provider: "youtube", itemKind: "video", itemId, watchedAt: timestampOf(raw) }
}

const TWITCH_KIND: Record<string, "live" | "clip" | "vod"> = {
  stream: "live",
  live: "live",
  video: "vod",
  vod: "vod",
  clip: "clip",
}

/**
 * Twitch visits map to the API's ids: a stream is its channel login (the stored
 * id was the stream's own id, which the API does not know), a clip its slug, a
 * VOD its numeric id. Entries that cannot name their login are dropped.
 */
export function parseTwitchEntry(raw: unknown): DeviceEntry | null {
  if (!isRaw(raw)) return null
  const kind = TWITCH_KIND[String(raw.kind ?? raw.type ?? "")]
  if (!kind) return null
  const watchedAt = timestampOf(raw)
  if (kind === "live") {
    const name = typeof raw.name === "string" ? raw.name : typeof raw.streamer_name === "string" ? raw.streamer_name : ""
    const login = (typeof raw.login === "string" ? raw.login : name).toLowerCase()
    return TWITCH_LOGIN.test(login) ? { provider: "twitch", itemKind: "stream", itemId: login, watchedAt } : null
  }
  const id = typeof raw.id === "string" ? raw.id : ""
  if (kind === "clip") {
    return TWITCH_CLIP_SLUG.test(id) ? { provider: "twitch", itemKind: "clip", itemId: id, watchedAt } : null
  }
  return TWITCH_VOD_ID.test(id) ? { provider: "twitch", itemKind: "video", itemId: id, watchedAt } : null
}

export function parseDeviceEntries(provider: MediaProvider, stored: unknown): DeviceEntry[] {
  if (!Array.isArray(stored)) return []
  const parse = provider === "youtube" ? parseYoutubeEntry : parseTwitchEntry
  return stored.flatMap((raw) => {
    const entry = parse(raw)
    return entry ? [entry] : []
  })
}

function readRaw(provider: MediaProvider): unknown[] {
  try {
    const json = localStorage.getItem(DEVICE_KEYS[provider])
    const parsed: unknown = json ? JSON.parse(json) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** The device history of one provider as account-history entries, newest first. */
export function readDevice(provider: MediaProvider): DeviceEntry[] {
  return parseDeviceEntries(provider, readRaw(provider)).sort((a, b) => b.watchedAt - a.watchedAt)
}

/**
 * Records a visit, newest first, in the shape its own history page reads
 * (`snapshot` carries the title, channel and thumbnail that page draws). The
 * same item is moved to the top instead of repeating.
 */
export function recordDevice(provider: MediaProvider, snapshot: Raw & { id: string }, now = Date.now()): void {
  try {
    const sameItem = (other: unknown): boolean => {
      if (!isRaw(other)) return false
      if (provider === "youtube") return youtubeIdOf(other) === snapshot.id
      return other.id === snapshot.id && (other.kind ?? other.type) === snapshot.kind
    }
    const rest = readRaw(provider).filter((other) => !sameItem(other))
    const next = [{ ...snapshot, timestamp: now }, ...rest].slice(0, MAX_DEVICE_ITEMS)
    localStorage.setItem(DEVICE_KEYS[provider], JSON.stringify(next))
  } catch {
    // storage unavailable or full: the visit is just not remembered
  }
}

/** Forgets one provider's device history, or both. */
export function clearDevice(provider?: MediaProvider): void {
  try {
    for (const p of provider ? [provider] : (["youtube", "twitch"] as const)) localStorage.removeItem(DEVICE_KEYS[p])
  } catch {
    // nothing to clear
  }
}

/** Forgets one item of one provider's device history (the Biblioteca "Quitar"). */
export function removeDevice(provider: MediaProvider, itemId: string): void {
  try {
    const keep = readRaw(provider).filter((other) => {
      if (!isRaw(other)) return false
      return (provider === "youtube" ? youtubeIdOf(other) : other.id) !== itemId
    })
    localStorage.setItem(DEVICE_KEYS[provider], JSON.stringify(keep))
  } catch {
    // storage unavailable: nothing to remove
  }
}
