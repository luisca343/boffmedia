import { describe, it, expect } from "vitest"
import { filterPlots, plotHref, plotKey, plotLocks, townsOf } from "./catastro"

const plot = (over: Record<string, unknown> = {}) => ({ id: 1, town: "pueblo_mizu", number: 7, status: "ocupada", owner: { uuid: "u1", username: "Ash" }, ...over }) as never

describe("plotKey", () => {
  it("keeps the four known states and folds the rest into sin_registrar", () => {
    expect(plotKey({ status: "embargada" } as never)).toBe("embargada")
    expect(plotKey({ status: "sin_registrar" } as never)).toBe("sin_registrar")
    expect(plotKey({ status: "otra" } as never)).toBe("sin_registrar")
  })
})

describe("filterPlots", () => {
  const plots = [plot(), plot({ number: 12, status: "vacante", owner: null }), plot({ town: "pueblo_kaze", number: 70, owner: { uuid: "u2", username: "Misty" } })]
  const all = { town: "todos", status: "todas" as const, q: "" }
  it("returns everything without a filter", () => expect(filterPlots(plots, all)).toHaveLength(3))
  it("filters by town and by state", () => {
    expect(filterPlots(plots, { ...all, town: "pueblo_kaze" })).toHaveLength(1)
    expect(filterPlots(plots, { ...all, status: "vacante" })).toHaveLength(1)
  })
  it("searches the number and the owner's name, ignoring case", () => {
    expect(filterPlots(plots, { ...all, q: "mis" })).toHaveLength(1)
    expect(filterPlots(plots, { ...all, q: "7" })).toHaveLength(2)
  })
})

describe("townsOf", () => {
  it("lists each town once, sorted", () => expect(townsOf([plot(), plot({ town: "a" }), plot()])).toEqual(["a", "pueblo_mizu"]))
})

describe("plotLocks", () => {
  it("an occupied plot cannot be auctioned", () => {
    expect(plotLocks(plot())).toEqual({ reassign: null, convoke: "occupied", seize: null, free: null })
  })
  it("a plot in auction closes the other actions with the right reason", () => {
    expect(plotLocks(plot({ status: "subasta", owner: null }))).toEqual({ reassign: "reassignAuction", convoke: "hasAuction", seize: "cancelAuction", free: "cancelAuction" })
  })
  it("a seized plot can be freed or auctioned, not seized again", () => {
    expect(plotLocks(plot({ status: "embargada", owner: null }))).toEqual({ reassign: null, convoke: null, seize: "alreadySeized", free: null })
  })
  it("a vacant plot is already free, and one with no register row cannot be auctioned yet", () => {
    expect(plotLocks(plot({ status: "vacante", owner: null })).free).toBe("alreadyVacant")
    expect(plotLocks(plot({ id: null, status: "sin_registrar", owner: null })).convoke).toBe("unregistered")
  })
})

describe("plotHref", () => {
  it("links to the Mapa with the plot selected", () => expect(plotHref("a__b 1")).toBe("/smartrotom/gobierno/mapa?id=a__b%201"))
})
