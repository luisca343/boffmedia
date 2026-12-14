import { describe, expect, it } from "vitest"
import {
  DISPLAY_DEFAULTS,
  defaultDisplay,
  migrateDisplay,
  parseDisplay,
  resolveStoredDisplay,
} from "./display"

describe("migrateDisplay (v1 -> v2)", () => {
  it("maps verde to menta and keeps the other inks", () => {
    expect(migrateDisplay({ accent: "verde" }).ink).toBe("menta")
    expect(migrateDisplay({ accent: "azul" }).ink).toBe("azul")
    expect(migrateDisplay({ accent: "amarillo" }).ink).toBe("amarillo")
    expect(migrateDisplay({ accent: "rosa" }).ink).toBe("rosa")
    expect(migrateDisplay({ accent: "naranja" }).ink).toBe("naranja")
  })

  it("sends morado to the default ink", () => {
    expect(migrateDisplay({ accent: "morado" }).ink).toBe(DISPLAY_DEFAULTS.plumaje.ink)
  })

  it("drops font, card style and darkness, keeps density and maps reactions", () => {
    const out = migrateDisplay({
      accent: "azul",
      font: "chirp",
      cardStyle: "tarjeta",
      darkness: "lightsout",
      density: "compacto",
      reactions: "simple",
    })
    expect(out).toEqual({ style: "plumaje", ink: "azul", density: "compacto", reactions: "solo" })
    expect(out).not.toHaveProperty("font")
    expect(out).not.toHaveProperty("cardStyle")
    expect(out).not.toHaveProperty("darkness")
  })

  it("maps expresivas to cinco", () => {
    expect(migrateDisplay({ reactions: "expresivas" }).reactions).toBe("cinco")
  })

  it("gives the defaults for non-objects", () => {
    expect(migrateDisplay(null)).toEqual(defaultDisplay(false))
    expect(migrateDisplay("x")).toEqual(defaultDisplay(false))
  })
})

describe("parseDisplay (v2)", () => {
  it("returns null for corrupt or absent JSON", () => {
    expect(parseDisplay(null)).toBeNull()
    expect(parseDisplay("")).toBeNull()
    expect(parseDisplay("{nope")).toBeNull()
    expect(parseDisplay("42")).toBeNull()
  })

  it("keeps valid fields and defaults unknown ones", () => {
    expect(
      parseDisplay(JSON.stringify({ style: "clasico", ink: "rosa", density: "compacto", reactions: "solo" })),
    ).toEqual({ style: "clasico", ink: "rosa", density: "compacto", reactions: "solo" })
    expect(parseDisplay(JSON.stringify({ style: "clasico", ink: "morado" }))?.ink).toBe("azul")
    expect(parseDisplay(JSON.stringify({ ink: "nope" }))?.ink).toBe("amarillo")
  })
})

describe("resolveStoredDisplay", () => {
  it("in game the default is compacto only when nothing is stored", () => {
    expect(resolveStoredDisplay(null, null, true).density).toBe("compacto")
    expect(resolveStoredDisplay(null, null, false).density).toBe("comodo")
    const stored = JSON.stringify({ style: "plumaje", ink: "azul", density: "comodo", reactions: "cinco" })
    expect(resolveStoredDisplay(stored, null, true).density).toBe("comodo")
  })

  it("maps v1 and keeps the in-game default when v1 never stored a density", () => {
    const v1 = JSON.stringify({ accent: "verde" })
    expect(resolveStoredDisplay(null, v1, false)).toMatchObject({ ink: "menta", density: "comodo" })
    expect(resolveStoredDisplay(null, v1, true)).toMatchObject({ ink: "menta", density: "compacto" })
  })

  it("a density the v1 reader chose wins over the in-game default", () => {
    const out = resolveStoredDisplay(null, JSON.stringify({ accent: "verde", density: "comodo" }), true)
    expect(out.density).toBe("comodo")
  })

  it("v2 wins over v1", () => {
    const v2 = JSON.stringify({ style: "clasico", ink: "azul", density: "comodo", reactions: "cinco" })
    expect(resolveStoredDisplay(v2, JSON.stringify({ accent: "verde" }), false).style).toBe("clasico")
  })

  it("corrupt JSON in both keys gives the defaults", () => {
    expect(resolveStoredDisplay("{x", "{y", false)).toEqual(defaultDisplay(false))
  })
})
