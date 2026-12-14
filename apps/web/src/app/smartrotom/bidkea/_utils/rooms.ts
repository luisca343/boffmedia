/** The estancias a piece can sit in, in chip order. «Todo» is a filter, not a room. */
export const ROOM_IDS = ["salon", "dormitorio", "comedor", "luz", "deco", "musica", "taller", "entrada"] as const
export type RoomId = (typeof ROOM_IDS)[number]

/** The filter that shows every room: with the eight rooms, the nine chips of the canvas. */
export const ROOM_ALL = "todo"
export type RoomFilter = RoomId | typeof ROOM_ALL

export const SORTS = ["dest", "asc", "desc", "name"] as const
export type SortId = (typeof SORTS)[number]
export const DEFAULT_SORT: SortId = "dest"

/** The fields the catalogue helpers read; the generated catalogue piece satisfies it. */
export interface RoomPiece {
  slug: string
  name: string
  room: string
  price: number
}

/** «Todo» plus ONLY the rooms that have at least one piece, in the canonical order. */
export function roomChips(pieces: readonly Pick<RoomPiece, "room">[]): RoomFilter[] {
  const present = new Set(pieces.map((piece) => piece.room))
  return [ROOM_ALL, ...ROOM_IDS.filter((room) => present.has(room))]
}

/** An unknown id (stale URL, old state) is treated as «Todo». */
export function asRoomFilter(value: string | null | undefined): RoomFilter {
  return (ROOM_IDS as readonly string[]).includes(value ?? "") ? (value as RoomId) : ROOM_ALL
}

export function filterByRoom<T extends Pick<RoomPiece, "room">>(pieces: readonly T[], room: RoomFilter): T[] {
  return room === ROOM_ALL ? [...pieces] : pieces.filter((piece) => piece.room === room)
}

/** «Destacados» keeps the catalogue's own order (the file order); the others sort a copy. */
export function sortPieces<T extends Pick<RoomPiece, "name" | "price">>(pieces: readonly T[], sort: SortId): T[] {
  const copy = [...pieces]
  if (sort === "asc") return copy.sort((a, b) => a.price - b.price)
  if (sort === "desc") return copy.sort((a, b) => b.price - a.price)
  if (sort === "name") return copy.sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }))
  return copy
}
