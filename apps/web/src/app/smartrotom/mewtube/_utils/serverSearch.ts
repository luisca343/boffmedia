import type { ServerVideoDto } from "@boffmedia/shared"

/** Lower case, no accents: "Guía" and "guia" are the same word. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

/** Every word of the query appears in the text, in any order (case and accent insensitive). */
export function matchesQuery(text: string, q: string): boolean {
  const words = fold(q).split(/\s+/).filter(Boolean)
  if (words.length === 0) return false
  const haystack = fold(text)
  return words.every((w) => haystack.includes(w))
}

/**
 * Search over the server's rails, in the browser (no server search endpoint,
 * D-40): channels whose name matches, then videos whose title or channel does.
 */
export function searchServer(videos: ServerVideoDto[], q: string) {
  const channels = new Map<string, string>()
  const matched: ServerVideoDto[] = []
  for (const v of videos) {
    const channelMatch = matchesQuery(v.channelTitle, q)
    if (channelMatch && !channels.has(v.channelId)) channels.set(v.channelId, v.channelTitle)
    if (channelMatch || matchesQuery(v.title, q)) matched.push(v)
  }
  return {
    channels: [...channels].map(([id, title]) => ({ id, title })),
    videos: matched,
  }
}
