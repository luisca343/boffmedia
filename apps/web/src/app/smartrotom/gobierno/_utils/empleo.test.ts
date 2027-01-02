import { describe, expect, it } from "vitest"
import { empleoQuery, readEmpleo } from "./empleo"

const at = (query: string) => readEmpleo(new URLSearchParams(query))

describe("where the player is inside Empleo", () => {
  it("opens the offers for an address nobody knows", () => {
    expect(at("")).toEqual({ tab: "ofertas", id: null, nuevo: false })
    expect(at("ver=otra-cosa")).toEqual({ tab: "ofertas", id: null, nuevo: false })
  })

  it("comes back to the same record", () => {
    expect(at(empleoQuery("contratos", "abc"))).toEqual({ tab: "contratos", id: "abc", nuevo: false })
    expect(at(empleoQuery("transporte"))).toEqual({ tab: "transporte", id: null, nuevo: false })
    expect(empleoQuery("ofertas")).toBe("")
  })

  it("tells a new contract from a contract", () => {
    expect(at("ver=contratos&id=nuevo")).toEqual({ tab: "contratos", id: null, nuevo: true })
  })
})
