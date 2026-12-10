import { describe, expect, it } from "vitest"
import { compareHref, formIndexOf, parseSlot, slotParam, statRows, swapHref } from "./compare"

describe("parseSlot", () => {
  it("reads a dex number and an optional form", () => {
    expect(parseSlot("6")).toEqual({ kind: "ok", dex: 6, form: "base" })
    expect(parseSlot("6:mega-x")).toEqual({ kind: "ok", dex: 6, form: "mega-x" })
    expect(parseSlot("149:BASE")).toEqual({ kind: "ok", dex: 149, form: "base" })
  })

  it("a missing side is empty", () => {
    for (const raw of [null, undefined, ""]) expect(parseSlot(raw)).toEqual({ kind: "empty" })
  })

  it("anything else is bad", () => {
    for (const raw of ["junk", "0", "-3", "6:", "6:a b", "12345", "6;7", "../x", "6:mega:x"]) expect(parseSlot(raw)).toEqual({ kind: "bad" })
  })
})

describe("addresses", () => {
  it("spells a side without :base", () => {
    expect(slotParam(6, "base")).toBe("6")
    expect(slotParam(6, "mega-x")).toBe("6:mega-x")
  })

  it("swaps the sides and drops an empty one", () => {
    expect(compareHref("6", "149")).toBe("/smartrotom/pokedex/comparar?a=6&b=149")
    expect(swapHref("6", "149")).toBe("/smartrotom/pokedex/comparar?a=149&b=6")
    expect(swapHref("6", null)).toBe("/smartrotom/pokedex/comparar?b=6")
    expect(compareHref(null, null)).toBe("/smartrotom/pokedex/comparar")
  })
})

describe("formIndexOf", () => {
  const forms = [{ name: "base" }, { name: "mega-x" }, { name: "Mega-Y" }]
  it("finds a form by name, base being the first", () => {
    expect(formIndexOf(forms, "base")).toBe(0)
    expect(formIndexOf(forms, "mega-y")).toBe(2)
    expect(formIndexOf([{ name: "alola" }], "base")).toBe(0)
  })
  it("returns -1 for a form the species does not have", () => {
    expect(formIndexOf(forms, "gmax")).toBe(-1)
    expect(formIndexOf(undefined, "base")).toBe(-1)
  })
})

describe("statRows", () => {
  const a = { hp: 78, attack: 84, defense: 78, specialAttack: 109, specialDefense: 85, speed: 100 }
  const b = { hp: 91, attack: 134, defense: 95, specialAttack: 100, specialDefense: 100, speed: 80 }
  it("pairs the six stats and a total, naming the larger side", () => {
    const rows = statRows(a, b)
    expect(rows.map((r) => r.key)).toEqual(["hp", "attack", "defense", "specialAttack", "specialDefense", "speed", "total"])
    expect(rows[0]).toEqual({ key: "hp", a: 78, b: 91, side: "b" })
    expect(rows[3].side).toBe("a")
    expect(rows[6]).toEqual({ key: "total", a: 534, b: 600, side: "b" })
  })
  it("a tie has no side", () => {
    expect(statRows(a, a).every((r) => r.side === "tie")).toBe(true)
  })
  it("a side without stats gives no rows", () => {
    expect(statRows(undefined, b)).toEqual([])
  })
})
