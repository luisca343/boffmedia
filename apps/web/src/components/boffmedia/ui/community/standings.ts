/**
 * Standing under one metric, computed over the FULL list before any search
 * filter: ties share a place (1, 2, 2, 4), so a rank never depends on what the
 * viewer typed or on the order rows came back in.
 */
export function standings<T>(rows: readonly T[], metric: (row: T) => number): Map<T, number> {
  const values = rows.map(metric).sort((a, b) => b - a)
  const firstIndex = new Map<number, number>()
  values.forEach((v, i) => {
    if (!firstIndex.has(v)) firstIndex.set(v, i)
  })
  const out = new Map<T, number>()
  for (const row of rows) out.set(row, (firstIndex.get(metric(row)) ?? 0) + 1)
  return out
}
