import { describe, expect, it } from "vitest"
import { VIARIA_TABS, parseViariaTab, viariaTabOf } from "./tabs"

describe("tab allow-list", () => {
  it("accepts every section and nothing else", () => {
    for (const tab of VIARIA_TABS) expect(parseViariaTab(tab)).toBe(tab)
    for (const raw of ["PLANO", "admin", "../etc", "toString", "", null]) expect(parseViariaTab(raw)).toBeNull()
  })

  it("takes the former nine to where they live now", () => {
    expect(["red", "carreteras", "inventario", "carteles", "rotondas", "incidencias", "obras", "gps", "historial"].map(parseViariaTab)).toEqual([
      "plano", "vias", "senales", "senales", "plano", "conservacion", "conservacion", "plano", "historial",
    ])
  })

  it("opens the plan, or Señales for a link to one sign", () => {
    expect(viariaTabOf(null)).toBe("plano")
    expect(viariaTabOf("unknown")).toBe("plano")
    expect(viariaTabOf(null, "12")).toBe("senales")
    expect(viariaTabOf("historial", "12")).toBe("historial")
  })
})
