import { afterEach, describe, expect, it, vi } from "vitest"
import { lookStore, parseLook } from "./useLook"

afterEach(() => vi.unstubAllGlobals())

describe("parseLook", () => {
  it("accepts the three looks", () => {
    for (const look of ["rotom", "rojo", "grafito"] as const) expect(parseLook(look)).toBe(look)
  })

  it("maps anything else to rotom", () => {
    for (const raw of ["", "Rojo", "red", "graphite", 0, false, null, undefined, {}]) expect(parseLook(raw)).toBe("rotom")
  })
})

describe("lookStore", () => {
  it("B-114: the choice lives in localStorage under pk-dex:look and survives a reload", () => {
    const saved = new Map<string, string>()
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    }
    vi.stubGlobal("window", { localStorage: storage, addEventListener: () => undefined, removeEventListener: () => undefined })
    expect(lookStore.get()).toBe("rotom")
    lookStore.set("rojo")
    expect(saved.get("pk-dex:look")).toBe(JSON.stringify("rojo"))
    expect(lookStore.get()).toBe("rojo")
  })
})
