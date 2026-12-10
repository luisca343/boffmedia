import { describe, expect, it } from "vitest"
import type { Pokemon } from "@/types/Pokemon"
import { originHref, originParam, parseOrigin } from "./originLink"

const catalogue = [
  { name: "Charizard", dex: 6, defaultForms: [], generation: 1, forms: [{ name: "base" }, { name: "megax" }] },
  { name: "Unown", dex: 201, defaultForms: [], generation: 2, forms: [{ name: "base" }] },
] as unknown as Pokemon[]

describe("originLink", () => {
  it("round-trips through the URL param", () => {
    const raw = decodeURIComponent(originParam(6, "base", "moves"))
    expect(raw).toBe("6/base#moves")
    expect(parseOrigin(raw, catalogue)).toEqual({ dex: 6, form: "base", section: "moves", name: "Charizard" })
  })

  it("keeps a real form and builds the entry href with the section", () => {
    const o = parseOrigin("6/megax#info", catalogue)!
    expect(originHref(o)).toBe("/smartrotom/pokedex/entrada/6/megax#info")
    expect(originHref(parseOrigin("201/base#moves", catalogue)!)).toBe("/smartrotom/pokedex/entrada/201#moves")
  })

  it("ignores unknown species, forms and sections and malformed text", () => {
    for (const raw of ["9999/base#moves", "6/zzz#moves", "6/base#nope", "6/base", "abc", "", "../x/base#moves", "6/base#moves#x", null, undefined]) {
      expect(parseOrigin(raw as string | null, catalogue)).toBeNull()
    }
  })
})
