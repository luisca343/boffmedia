import { describe, expect, it } from "vitest"
import { formatBlock, plotLabel, statusOf, toGarageVehicle } from "./vehicle"

const wire = { ref: "a1", model: "Camaro", live: true, driving: false, marked: false, pinned: false, distance: 12.4 }

describe("garage vehicle mapping", () => {
  it("ranks driving above live above last seen", () => {
    expect(statusOf({ live: true, driving: true })).toBe("driving")
    expect(statusOf({ live: true, driving: false })).toBe("live")
    expect(statusOf({ live: false, driving: false })).toBe("lastSeen")
  })

  it("keeps coordinates only for the owner and rounds them", () => {
    expect(toGarageVehicle(wire).position).toBeUndefined()
    expect(toGarageVehicle({ ...wire, x: 120.4, z: -47.6 }).position).toEqual({ x: 120, z: -48 })
  })

  it("never shows a non-finite position", () => {
    expect(toGarageVehicle({ ...wire, x: Number.NaN, z: 3 }).position).toBeUndefined()
  })

  it("keeps an empty tank and zero damage, but hides old or invalid measurements", () => {
    const card = { ...wire, code: "7CA68D44", fuel: 0, damage: 0 }
    expect(toGarageVehicle(card)).toMatchObject({ code: card.code, fuel: 0, damage: 0 })
    expect(toGarageVehicle({ ...card, live: false })).toMatchObject({
      code: card.code, fuel: undefined, damage: undefined, status: "lastSeen",
    })
    expect(toGarageVehicle({ ...card, fuel: Infinity, damage: NaN })).toMatchObject({
      fuel: undefined, damage: undefined,
    })
  })

  it("rounds the distance and never goes negative", () => {
    expect(toGarageVehicle(wire).distance).toBe(12)
    expect(toGarageVehicle({ ...wire, distance: -3 }).distance).toBe(0)
  })

  it("numbers plazas from 01 and signs blocks", () => {
    expect(plotLabel(0)).toBe("01")
    expect(plotLabel(11)).toBe("12")
    expect(formatBlock(12)).toBe("+12")
    expect(formatBlock(-340)).toBe("-340")
    expect(formatBlock(0)).toBe("0")
  })
})
