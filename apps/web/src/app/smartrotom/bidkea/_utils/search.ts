/** Lowercase and accent-stripped, so «Sofá» is found by «sofa». */
export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
}

export interface SearchablePiece {
  name: string
  description: string
}

/** True when the name or the description contains the query. An empty query matches everything. */
export function matchesQuery(piece: SearchablePiece, query: string): boolean {
  const needle = normalizeText(query)
  if (!needle) return true
  return normalizeText(`${piece.name} ${piece.description}`).includes(needle)
}

export function searchPieces<T extends SearchablePiece>(pieces: readonly T[], query: string): T[] {
  return normalizeText(query) ? pieces.filter((piece) => matchesQuery(piece, query)) : [...pieces]
}
