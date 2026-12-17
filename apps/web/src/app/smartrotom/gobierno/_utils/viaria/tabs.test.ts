import { describe, expect, it } from "vitest"
import { DEFAULT_VIARIA_TAB, LIVE_TABS, VIARIA_TABS, parseViariaTab, viariaTabOf } from "./tabs"

describe("tab allow-list", () => {
  it("keeps the prototype order", () => {
    expect(VIARIA_TABS).toEqual(["red", "carreteras", "inventario", "carteles", "rotondas", "incidencias", "obras", "gps", "historial"])
  })

  it("accepts every listed tab and nothing else", () => {
    for (const tab of VIARIA_TABS) expect(parseViariaTab(tab)).toBe(tab)
    expect(parseViariaTab("RED")).toBeNull()
    expect(parseViariaTab("admin")).toBeNull()
    expect(parseViariaTab("../etc")).toBeNull()
    expect(parseViariaTab("")).toBeNull()
    expect(parseViariaTab(null)).toBeNull()
  })

  it("opens Carteles with no parameter, as the historical link did", () => {
    expect(DEFAULT_VIARIA_TAB).toBe("carteles")
    expect(viariaTabOf(null)).toBe("carteles")
    expect(viariaTabOf("unknown")).toBe("carteles")
    expect(viariaTabOf("red")).toBe("red")
  })

  it("has no tab left waiting for its registry", () => {
    expect(LIVE_TABS).toEqual(VIARIA_TABS)
  })
})
