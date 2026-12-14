import { describe, expect, it } from "vitest"
import { ROOM_ALL, asRoomFilter, filterByRoom, roomChips, sortPieces } from "./rooms"
import { matchesQuery, normalizeText, searchPieces } from "./search"

const pieces = [
  { slug: "sofa", name: "Sofá hondo", description: "Para la siesta", room: "salon", price: 300 },
  { slug: "piano", name: "Piano", description: "Un piano de cola de tamaño real.", room: "musica", price: 1150 },
  { slug: "lampara", name: "Lámpara", description: "Luz cálida", room: "luz", price: 90 },
  { slug: "mesa", name: "Mesa", description: "Comedor para seis", room: "comedor", price: 90 },
]

describe("search", () => {
  it("ignores accents and case, in both directions", () => {
    expect(searchPieces(pieces, "SOFA").map((p) => p.slug)).toEqual(["sofa"])
    expect(searchPieces(pieces, "lámpara").map((p) => p.slug)).toEqual(["lampara"])
    expect(searchPieces(pieces, "lampara").map((p) => p.slug)).toEqual(["lampara"])
  })

  it("matches the description as well as the name", () => {
    expect(searchPieces(pieces, "cola").map((p) => p.slug)).toEqual(["piano"])
    expect(searchPieces(pieces, "siesta").map((p) => p.slug)).toEqual(["sofa"])
  })

  it("returns everything for an empty or blank query, as a copy", () => {
    expect(searchPieces(pieces, "")).toHaveLength(4)
    expect(searchPieces(pieces, "   ")).toHaveLength(4)
    expect(searchPieces(pieces, "")).not.toBe(pieces)
  })

  it("returns nothing when no piece matches", () => {
    expect(searchPieces(pieces, "dragon")).toEqual([])
    expect(matchesQuery(pieces[0], "dragon")).toBe(false)
  })

  it("normalizes accents and case", () => {
    expect(normalizeText("  Música ")).toBe("musica")
  })
})

describe("rooms", () => {
  it("lists «Todo» plus only the rooms that have pieces, in canonical order", () => {
    expect(roomChips(pieces)).toEqual([ROOM_ALL, "salon", "comedor", "luz", "musica"])
    expect(roomChips([])).toEqual([ROOM_ALL])
  })

  it("filters by room and keeps everything for «Todo»", () => {
    expect(filterByRoom(pieces, "luz").map((p) => p.slug)).toEqual(["lampara"])
    expect(filterByRoom(pieces, ROOM_ALL)).toHaveLength(4)
    expect(filterByRoom(pieces, "taller")).toEqual([])
  })

  it("treats an unknown room id as «Todo»", () => {
    expect(asRoomFilter("luz")).toBe("luz")
    expect(asRoomFilter("nope")).toBe(ROOM_ALL)
    expect(asRoomFilter(null)).toBe(ROOM_ALL)
  })

  it("sorts: Destacados keeps catalogue order, the rest sort a copy", () => {
    expect(sortPieces(pieces, "dest").map((p) => p.slug)).toEqual(["sofa", "piano", "lampara", "mesa"])
    expect(sortPieces(pieces, "asc").map((p) => p.slug)).toEqual(["lampara", "mesa", "sofa", "piano"])
    expect(sortPieces(pieces, "desc").map((p) => p.slug)).toEqual(["piano", "sofa", "lampara", "mesa"])
    expect(sortPieces(pieces, "name").map((p) => p.slug)).toEqual(["lampara", "mesa", "piano", "sofa"])
    expect(pieces.map((p) => p.slug)).toEqual(["sofa", "piano", "lampara", "mesa"])
  })
})
