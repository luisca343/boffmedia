import { afterEach, describe, expect, it, vi } from "vitest"
import { parseShortcuts, shortcutsStore } from "./useShortcuts"

afterEach(() => vi.unstubAllGlobals())

describe("parseShortcuts", () => {
  it("accepts on and off", () => {
    expect(parseShortcuts("on")).toBe("on")
    expect(parseShortcuts("off")).toBe("off")
  })

  it("maps anything else to on", () => {
    for (const raw of ["", "ON", "no", 0, false, null, undefined, {}]) expect(parseShortcuts(raw)).toBe("on")
  })
})

describe("shortcutsStore", () => {
  it("B-118: the choice lives in localStorage under pk-dex:shortcuts and survives a reload", () => {
    const saved = new Map<string, string>()
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    }
    vi.stubGlobal("window", { localStorage: storage, addEventListener: () => undefined, removeEventListener: () => undefined })
    expect(shortcutsStore.get()).toBe("on")
    shortcutsStore.set("off")
    expect(saved.get("pk-dex:shortcuts")).toBe(JSON.stringify("off"))
    expect(shortcutsStore.get()).toBe("off")
  })
})
