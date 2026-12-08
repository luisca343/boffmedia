import { describe, expect, it } from "vitest"
import { activeNavId, GAME_SLUGS, NAV_ITEMS } from "./nav"

describe("activeNavId", () => {
  it("activates Hoy on the arcade root and on the four game routes", () => {
    expect(activeNavId("/smartrotom/arcade")).toBe("hoy")
    expect(activeNavId("/smartrotom/arcade/")).toBe("hoy")
    for (const slug of GAME_SLUGS) expect(activeNavId(`/smartrotom/arcade/${slug}`)).toBe("hoy")
  })

  it("activates Premios on Cajas, Objetos and Entregas", () => {
    expect(activeNavId("/smartrotom/arcade/loot")).toBe("premios")
    expect(activeNavId("/smartrotom/arcade/coleccion")).toBe("premios")
    expect(activeNavId("/smartrotom/arcade/entregas")).toBe("premios")
  })

  it("gives Racha and Ajustes their own item", () => {
    expect(activeNavId("/smartrotom/arcade/racha")).toBe("racha")
    expect(activeNavId("/smartrotom/arcade/ajustes")).toBe("ajustes")
  })

  it("activates nothing for the removed maze, other apps or no pathname", () => {
    expect(activeNavId("/smartrotom/arcade/maze")).toBeNull()
    expect(activeNavId("/smartrotom/mina")).toBeNull()
    expect(activeNavId("/smartrotom/arcade2")).toBeNull()
    expect(activeNavId(null)).toBeNull()
  })

  it("has exactly four items, each with a distinct id", () => {
    expect(NAV_ITEMS.map((i) => i.id)).toEqual(["hoy", "racha", "premios", "ajustes"])
  })
})
