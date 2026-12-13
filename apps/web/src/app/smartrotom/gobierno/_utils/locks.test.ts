import { describe, it, expect } from "vitest"
import type { Me } from "../_types"
import { gate } from "./locks"

const me = (over: Partial<Me> = {}): Me => ({
  uuid: "11111111-1111-1111-1111-111111111111",
  username: "Mizu",
  rank: 1,
  isAdmin: false,
  balance: 100,
  actions: {
    multar: { ok: true },
    apelacion: { ok: false, why: "Reservado a Inspector o superior." },
  },
  ...over,
})

describe("gate", () => {
  it("opens when the account is linked, online and the rank allows it", () => {
    expect(gate(me(), "multar")).toEqual({ off: false, reason: null, why: null })
  })

  it("puts the missing identity before everything else", () => {
    const lock = gate(me({ uuid: null }), "apelacion", { offline: true, money: true, state: "Ya pagada" })
    expect(lock).toEqual({ off: true, reason: "identity", why: null })
  })

  it("treats a me that has not loaded as no identity", () => {
    expect(gate(undefined, "multar").reason).toBe("identity")
    expect(gate(null, "multar").reason).toBe("identity")
  })

  it("puts offline before rank, but only for money or filing actions", () => {
    expect(gate(me(), "apelacion", { offline: true, money: true }).reason).toBe("offline")
    expect(gate(me(), "apelacion", { offline: true }).reason).toBe("rank")
    expect(gate(me(), "multar", { offline: true })).toEqual({ off: false, reason: null, why: null })
  })

  it("takes the rank sentence from the server", () => {
    expect(gate(me(), "apelacion", { state: "Ya pagada" })).toEqual({
      off: true,
      reason: "rank",
      why: "Reservado a Inspector o superior.",
    })
  })

  it("locks an action the server does not list", () => {
    expect(gate(me(), "inventada")).toEqual({ off: true, reason: "rank", why: null })
  })

  it("shows the record's state reason last", () => {
    expect(gate(me(), "multar", { state: "Falta identificar al denunciado" })).toEqual({
      off: true,
      reason: "state",
      why: "Falta identificar al denunciado",
    })
  })

  it("ignores an empty state reason", () => {
    expect(gate(me(), "multar", { state: "" }).off).toBe(false)
    expect(gate(me(), "multar", { state: null }).off).toBe(false)
  })
})
