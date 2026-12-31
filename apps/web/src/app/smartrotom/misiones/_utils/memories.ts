export type Poster = { id: string; titulo: string }

export function readPosters(value: unknown): Poster[] | null {
  if (!Array.isArray(value)) return null
  const ids = new Set<string>()
  const rows: Poster[] = []
  for (const row of value) {
    if (typeof row?.id !== "string" || !/^[a-z0-9_]{1,64}$/.test(row.id) || ids.has(row.id)
      || typeof row.titulo !== "string" || !row.titulo.trim() || row.titulo.length > 100) return null
    ids.add(row.id)
    rows.push({ id: row.id, titulo: row.titulo })
  }
  return rows
}
