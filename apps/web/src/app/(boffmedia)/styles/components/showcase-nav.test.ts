import { describe, expect, it } from "vitest"
import { CHAPTERS } from "./showcase-data"
import { firstSectionId, resolveHash, sectionHref } from "./showcase-nav"

describe("resolveHash", () => {
  it("resolves a known id to its chapter", () => {
    expect(resolveHash("#botones", CHAPTERS)).toEqual({ chapter: "Primitivas", section: "botones" })
    expect(resolveHash("#corte", CHAPTERS)).toEqual({ chapter: "Patrones", section: "corte" })
    expect(resolveHash("#geometria", CHAPTERS)).toEqual({ chapter: "Bases", section: "geometria" })
  })

  it("accepts the id with or without the leading #", () => {
    expect(resolveHash("botones", CHAPTERS)).toEqual(resolveHash("#botones", CHAPTERS))
  })

  it("trims whitespace", () => {
    expect(resolveHash("  #botones  ", CHAPTERS)?.section).toBe("botones")
    expect(resolveHash("# botones", CHAPTERS)?.section).toBe("botones")
  })

  it("decodes percent-encoded ids", () => {
    expect(resolveHash("#pf%2Didentidad", CHAPTERS)).toEqual({ chapter: "Perfil", section: "pf-identidad" })
  })

  it("returns null for a malformed escape without throwing", () => {
    expect(() => resolveHash("#%E0%A4%A", CHAPTERS)).not.toThrow()
    expect(resolveHash("#%E0%A4%A", CHAPTERS)).toBeNull()
  })

  it("returns null for empty, bare # and unknown ids", () => {
    expect(resolveHash("", CHAPTERS)).toBeNull()
    expect(resolveHash("#", CHAPTERS)).toBeNull()
    expect(resolveHash("   ", CHAPTERS)).toBeNull()
    expect(resolveHash("#no-existe", CHAPTERS)).toBeNull()
  })

  it("resolves every indexed id to exactly one chapter", () => {
    for (const c of CHAPTERS) {
      for (const s of c.sections) {
        const holders = CHAPTERS.filter((x) => x.sections.some((y) => y.id === s.id))
        expect(holders.map((h) => h.name), `id ${s.id}`).toEqual([c.name])
        expect(resolveHash("#" + s.id, CHAPTERS), `id ${s.id}`).toEqual({ chapter: c.name, section: s.id })
      }
    }
  })
})

describe("sectionHref", () => {
  it("prefixes # and encodes the id", () => {
    expect(sectionHref("botones")).toBe("#botones")
    expect(sectionHref("a b")).toBe("#a%20b")
  })

  it("round-trips every id through resolveHash", () => {
    for (const c of CHAPTERS) {
      for (const s of c.sections) {
        expect(resolveHash(sectionHref(s.id), CHAPTERS)?.section, `id ${s.id}`).toBe(s.id)
      }
    }
  })
})

describe("firstSectionId", () => {
  it("is the first section of the chapter", () => {
    expect(firstSectionId(CHAPTERS[0])).toBe("color")
  })
})
