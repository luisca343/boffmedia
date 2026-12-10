import { describe, expect, it } from "vitest"
import { moveInGrid, nextMissing, paginaParam, parsePagina, regionCells } from "./progreso"

describe("parsePagina (OI-04)", () => {
  it("reads the flat pages and the regions", () => {
    expect(parsePagina("seguimiento")).toEqual({ kind: "flat", page: "seguimiento" })
    expect(parsePagina("dias")).toEqual({ kind: "flat", page: "dias" })
    expect(parsePagina("g1")).toEqual({ kind: "region", gen: 1 })
    expect(parsePagina("g9")).toEqual({ kind: "region", gen: 9 })
    expect(parsePagina("g1000")).toEqual({ kind: "region", gen: 1000 })
  })

  it("ignores a missing or malformed value", () => {
    for (const raw of [null, undefined, "", "g0", "g", "gx", "g-1", "G1", "kanto", "g1;2", "g12345", "../x"]) {
      expect(parsePagina(raw)).toEqual({ kind: "flat", page: "resumen" })
    }
  })

  it("round-trips through paginaParam", () => {
    for (const raw of ["resumen", "g3", "hitos", "objetivos"]) expect(paginaParam(parsePagina(raw))).toBe(raw)
  })
})

const species = [
  { dex: 3, generation: 1 },
  { dex: 1, generation: 1 },
  { dex: 2, generation: "1" },
  { dex: 152, generation: 2 },
]

describe("regionCells (B-108)", () => {
  it("lists the region's species in dex order with one state each", () => {
    const cells = regionCells(species, 1, new Set([1]), new Set([1, 2]))
    expect(cells).toEqual([
      { dex: 1, state: "caught" },
      { dex: 2, state: "seen" },
      { dex: 3, state: "unseen" },
    ])
  })

  it("is empty for a generation with no species", () => {
    expect(regionCells(species, 5, new Set(), new Set())).toEqual([])
  })
})

describe("nextMissing (B-108)", () => {
  const cells = regionCells(species, 1, new Set([1, 3]), new Set([1, 2, 3]))

  it("finds the next species that is not caught, after the selected one", () => {
    expect(nextMissing(cells, 1)?.dex).toBe(2)
  })

  it("wraps to the start of the region", () => {
    const more = regionCells(species, 1, new Set([2, 3]), new Set())
    expect(nextMissing(more, 3)?.dex).toBe(1)
  })

  it("starts from the top with nothing selected", () => {
    expect(nextMissing(cells, null)?.dex).toBe(2)
  })

  it("is null when the region is complete", () => {
    const done = regionCells(species, 1, new Set([1, 2, 3]), new Set())
    expect(nextMissing(done, 2)).toBeNull()
    expect(nextMissing([], null)).toBeNull()
  })

  it("is null when the selected one is the only one missing", () => {
    const one = regionCells(species, 1, new Set([1, 3]), new Set())
    expect(nextMissing(one, 2)).toBeNull()
  })
})

describe("moveInGrid", () => {
  it("moves by one across and by a row up and down", () => {
    expect(moveInGrid(5, "ArrowRight", 4, 20)).toBe(6)
    expect(moveInGrid(5, "ArrowLeft", 4, 20)).toBe(4)
    expect(moveInGrid(5, "ArrowDown", 4, 20)).toBe(9)
    expect(moveInGrid(5, "ArrowUp", 4, 20)).toBe(1)
  })

  it("stays at an edge and jumps with Home and End", () => {
    expect(moveInGrid(0, "ArrowLeft", 4, 20)).toBe(0)
    expect(moveInGrid(18, "ArrowDown", 4, 20)).toBe(18)
    expect(moveInGrid(7, "Home", 4, 20)).toBe(0)
    expect(moveInGrid(7, "End", 4, 20)).toBe(19)
  })
})
