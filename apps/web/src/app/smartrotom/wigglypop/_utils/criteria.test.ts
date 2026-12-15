import { describe, expect, it } from "vitest"
import { DEFAULT_FILTERS, type MarketFilters } from "../_hooks/useMarketUrl"
import { criteriaHref, criteriaLabels, criteriaToFilters, defaultSearchName, filtersToCriteria } from "./criteria"

const filters = (over: Partial<MarketFilters> = {}): MarketFilters => ({ ...DEFAULT_FILTERS, ...over })

describe("filtersToCriteria", () => {
  it("is empty for the default view", () => {
    expect(filtersToCriteria(filters())).toEqual({})
  })

  it("keeps only what the spec stores and drops view choices", () => {
    const c = filtersToCriteria(
      filters({
        q: " Dratini ",
        tipo: "pokemon",
        formats: ["fixed", "auction"],
        rarities: ["epico"],
        types: ["dragon"],
        shiny: true,
        perfect: true,
        min: 500,
        max: 9000,
        sort: "price-asc",
        page: 3,
        vista: "list",
      }),
    )
    expect(c).toEqual({
      search: "Dratini",
      kind: "mon",
      formats: ["fixed", "auction"],
      rarities: ["epico"],
      types: ["dragon"],
      shinyOnly: true,
      perfectOnly: true,
      priceMax: 9000,
    })
  })

  it("treats a ceiling at the rail's cap as no ceiling", () => {
    expect(filtersToCriteria(filters({ max: 60_000 }))).toEqual({})
  })
})

describe("criteriaToFilters", () => {
  it("round-trips the stored fields", () => {
    const f = filters({
      q: "Gible",
      tipo: "objeto",
      formats: ["offer"],
      rarities: ["raro", "legendario"],
      types: ["fire", "water"],
      legendary: true,
      max: 12_000,
    })
    expect(criteriaToFilters(filtersToCriteria(f))).toEqual(f)
  })

  it("resets min, sort, page and view (not stored)", () => {
    const back = criteriaToFilters(filtersToCriteria(filters({ q: "a", min: 10, sort: "iv", page: 2, vista: "list" })))
    expect(back).toEqual(filters({ q: "a" }))
  })

  it("falls back to defaults for unknown values and null criteria", () => {
    expect(criteriaToFilters(null)).toEqual(DEFAULT_FILTERS)
    const back = criteriaToFilters({
      kind: "weird",
      formats: ["nope" as never, "fixed"],
      types: ["not-a-type"],
      priceMax: -5,
    })
    expect(back.tipo).toBe("todo")
    expect(back.formats).toEqual(["fixed"])
    expect(back.types).toEqual([])
    expect(back.max).toBeNull()
  })
})

describe("criteriaHref", () => {
  it("opens the market with the filters in the URL", () => {
    const href = criteriaHref({ search: "Dratini", shinyOnly: true, priceMax: 5000 })
    const url = new URL(href, "http://x")
    expect(url.pathname).toBe("/smartrotom/wigglypop")
    expect(url.searchParams.get("q")).toBe("Dratini")
    expect(url.searchParams.get("shiny")).toBe("1")
    expect(url.searchParams.get("max")).toBe("5000")
    expect(url.searchParams.has("anuncio")).toBe(false)
  })

  it("is the bare market path for empty criteria", () => {
    expect(criteriaHref({})).toBe("/smartrotom/wigglypop")
  })
})

describe("labels and default name", () => {
  const t = (key: string, v?: Record<string, string | number>) => (v ? `${key}:${Object.values(v).join(",")}` : key)
  it("lists one label per condition", () => {
    expect(criteriaLabels({ search: "Dratini", shinyOnly: true, priceMax: 5000 }, t, String)).toEqual([
      "«Dratini»",
      "filters.shinyOnly",
      "rail.upTo:5000",
    ])
    expect(criteriaLabels({}, t, String)).toEqual([])
  })
  it("names from the first label, clamped to 40", () => {
    expect(defaultSearchName(["«Dratini»", "x"], "Mi búsqueda")).toBe("Dratini")
    expect(defaultSearchName([], "Mi búsqueda")).toBe("Mi búsqueda")
    expect(defaultSearchName(["a".repeat(60)], "f")).toHaveLength(40)
  })
})
