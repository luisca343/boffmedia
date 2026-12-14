/**
 * Flattens the pages of an infinite query into one list, once per id.
 *
 * The API pages by offset, so a trino published (or a row deleted) while the reader is
 * scrolling shifts the window and the same id can come back on the next page. The first
 * occurrence wins, which keeps the row where the reader already saw it.
 */
export function mergeById<T extends { id: number | string }>(
  pages: ReadonlyArray<{ items: ReadonlyArray<T> }> | undefined,
): T[] {
  if (!pages) return []
  const seen = new Set<number | string>()
  const out: T[] = []
  for (const page of pages) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      out.push(item)
    }
  }
  return out
}
