import { describe, expect, it } from "vitest"
import { createRequestGate } from "./requestGate"

describe("createRequestGate", () => {
  it("accepts only the latest answer", () => {
    const gate = createRequestGate()
    const first = gate.next()
    const second = gate.next()
    expect(gate.isCurrent(first)).toBe(false)
    expect(gate.isCurrent(second)).toBe(true)
  })

  it("cancels answers still in flight", () => {
    const gate = createRequestGate()
    const token = gate.next()
    gate.cancel()
    expect(gate.isCurrent(token)).toBe(false)
  })
})
