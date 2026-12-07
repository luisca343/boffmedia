/**
 * The one query-key factory for MewTube and MewTwitch (plan D-40). Every media
 * query and every invalidation reads its key from here, so an invalidation can
 * never miss a key by a typo. Keys are `readonly` tuples under the `media` root.
 */

export type MediaProvider = "youtube" | "twitch"

export const mediaKeys = {
  rails: () => ["media", "rails"] as const,
  wall: () => ["media", "wall"] as const,
  creators: () => ["media", "creators"] as const,
  accounts: (userId: string | null) => ["media", "accounts", userId] as const,
  /** Without a provider: every follow. The root `["media","follows",uuid]` prefixes every variant. */
  follows: (uuid: string | null, provider?: MediaProvider) => ["media", "follows", uuid, provider ?? "all"] as const,
  followsRoot: (uuid: string | null) => ["media", "follows", uuid] as const,
  saved: (uuid: string | null, kind: string) => ["media", "saved", uuid, kind] as const,
  savedState: (uuid: string | null, videoId: string) => ["media", "saved-state", uuid, videoId] as const,
  history: (uuid: string | null, provider: MediaProvider, resumable = false) =>
    (resumable ? (["media", "history", uuid, provider, "resumable"] as const) : (["media", "history", uuid, provider] as const)),
  /** Prefix of every history list of one player: remove, clear and import invalidate this. */
  historyRoot: (uuid: string | null) => ["media", "history", uuid] as const,
  historyItem: (uuid: string | null, provider: MediaProvider, kind: string, id: string) =>
    ["media", "history-item", uuid, provider, kind, id] as const,
  historyItemRoot: (uuid: string | null) => ["media", "history-item", uuid] as const,
  settings: (uuid: string | null) => ["media", "settings", uuid] as const,
  ranking: () => ["media", "ranking"] as const,
  adminSources: () => ["media", "admin-sources"] as const,
  schedule: (broadcasterId: string) => ["media", "schedule", broadcasterId] as const,
}
