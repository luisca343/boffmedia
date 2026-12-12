import { describe, expect, it } from "vitest"
import { hasCaptureTimes, isNuevo } from "./nuevo"

const mon = (capturedAt?: number) => ({ pokemon: { capturedAt } })

describe("hasCaptureTimes", () => {
  it("is off when no Pokémon carries a capture time", () => {
    expect(hasCaptureTimes([mon(), mon()])).toBe(false)
    expect(hasCaptureTimes([])).toBe(false)
  })
  it("is on when one does", () => {
    expect(hasCaptureTimes([mon(), mon(5)])).toBe(true)
  })
})

describe("isNuevo", () => {
  it("shows none without a last visit", () => {
    expect(isNuevo(100, null)).toBe(false)
  })
  it("shows none without a capture time", () => {
    expect(isNuevo(undefined, 100)).toBe(false)
  })
  it("is strictly greater than the last visit", () => {
    expect(isNuevo(101, 100)).toBe(true)
    expect(isNuevo(100, 100)).toBe(false)
    expect(isNuevo(99, 100)).toBe(false)
  })
})
