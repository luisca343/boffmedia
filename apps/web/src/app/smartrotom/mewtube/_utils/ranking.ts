/**
 * The weekly ranking rail (plan D-43, OA-3). The server sends the order and
 * nothing else, so the rail shows the order only: there is no viewer count
 * anywhere in it, and no constant to turn one on.
 */

/** One featured place and four in the list. */
export const RANKING_SIZE = 5

/** The ids to ask YouTube about: the server's order, without repeats, capped. */
export function rankedIds(items: ReadonlyArray<{ videoId: string }>): string[] {
  const seen = new Set<string>()
  const ids: string[] = []
  for (const { videoId } of items) {
    if (!videoId || seen.has(videoId)) continue
    seen.add(videoId)
    ids.push(videoId)
    if (ids.length === RANKING_SIZE) break
  }
  return ids
}

/** Puts YouTube's answer back in the server's order; a video YouTube no longer returns drops out. */
export function inRankOrder<T>(ids: readonly string[], videos: readonly T[], idOf: (v: T) => string): T[] {
  const byId = new Map(videos.map((v) => [idOf(v), v]))
  return ids.flatMap((id) => {
    const v = byId.get(id)
    return v ? [v] : []
  })
}
