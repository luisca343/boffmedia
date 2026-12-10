import { afterEach, describe, expect, it, vi } from "vitest"
import { CONSULTA_TABS, consultaHref, consultaTabStore, parseConsultaTab } from "./useConsultaTab"

afterEach(() => vi.unstubAllGlobals())

describe("parseConsultaTab", () => {
  it("accepts the three tabs", () => {
    for (const tab of CONSULTA_TABS) expect(parseConsultaTab(tab)).toBe(tab)
  })

  it("B-08: anything else is Tipos", () => {
    for (const raw of ["x", 1, null, undefined, "Tipos", "", {}, ["tipos"]]) expect(parseConsultaTab(raw)).toBe("tipos")
  })
})

describe("consultaHref", () => {
  it("points at the tab's route", () => {
    expect(consultaHref("tipos")).toBe("/smartrotom/pokedex/tipos")
    expect(consultaHref("habilidades")).toBe("/smartrotom/pokedex/habilidades")
  })
})

describe("consultaTabStore", () => {
  it("B-11: the choice lives in localStorage under pk-dex:consulta-tab", () => {
    const saved = new Map<string, string>()
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })
    expect(consultaTabStore.get()).toBe("tipos")
    consultaTabStore.set("habilidades")
    expect(saved.get("pk-dex:consulta-tab")).toBe(JSON.stringify("habilidades"))
    expect(consultaTabStore.get()).toBe("habilidades")
  })
})
