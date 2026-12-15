import { describe, expect, it } from "vitest"
import { activeNavId, GAME_SLUGS, NAV_ITEMS } from "./nav"

const ROOT = "/smartrotom/arcade"

describe("activeNavId", () => {
  it("activates Hoy on the arcade root and on the four game routes", () => {
    expect(activeNavId("/smartrotom/arcade")).toBe("hoy")
    expect(activeNavId("/smartrotom/arcade/")).toBe("hoy")
    for (const slug of GAME_SLUGS) expect(activeNavId(`/smartrotom/arcade/${slug}`)).toBe("hoy")
  })

  it("activates Premios on Cajas, Objetos and Álbum", () => {
    expect(activeNavId("/smartrotom/arcade/loot")).toBe("premios")
    expect(activeNavId("/smartrotom/arcade/coleccion")).toBe("premios")
    expect(activeNavId("/smartrotom/arcade/album")).toBe("premios")
  })

  it("gives Ajustes its own item", () => {
    expect(activeNavId("/smartrotom/arcade/ajustes")).toBe("ajustes")
  })

  it("activates nothing for the removed racha, entregas and maze routes, other apps or no pathname", () => {
    expect(activeNavId(`${ROOT}/racha`)).toBeNull()
    expect(activeNavId(`${ROOT}/entregas`)).toBeNull()
    expect(activeNavId("/smartrotom/arcade/maze")).toBeNull()
    expect(activeNavId("/smartrotom/mina")).toBeNull()
    expect(activeNavId("/smartrotom/arcade2")).toBeNull()
    expect(activeNavId(null)).toBeNull()
  })

  it("has exactly three items, each with a distinct id", () => {
    expect(NAV_ITEMS.map((i) => i.id)).toEqual(["hoy", "premios", "ajustes"])
  })
})
