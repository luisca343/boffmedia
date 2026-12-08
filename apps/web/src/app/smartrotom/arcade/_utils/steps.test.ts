import { describe, expect, it } from "vitest"
import { deriveSteps } from "./steps"

const base = { signedIn: true, canClaim: false, boxesOwned: 0, deliverable: 0 }
const done = (input: Parameters<typeof deriveSteps>[0]) =>
  Object.fromEntries(deriveSteps(input).steps.map((s) => [s.id, s.done]))

describe("deriveSteps", () => {
  it("keeps the four steps in order", () => {
    expect(deriveSteps(base).steps.map((s) => s.id)).toEqual(["claim", "play", "open", "deliver"])
  })

  it("makes claim current while the reward is ready", () => {
    const r = deriveSteps({ ...base, canClaim: true, boxesOwned: 2 })
    expect(r.current).toBe("claim")
    expect(done({ ...base, canClaim: true })).toMatchObject({ claim: false })
  })

  it("never marks Juega done, however much is finished", () => {
    expect(done(base).play).toBe(false)
    expect(done({ ...base, boxesOwned: 3, deliverable: 4 }).play).toBe(false)
  })

  it("moves to boxes, then deliveries, then Juega", () => {
    expect(deriveSteps({ ...base, boxesOwned: 2, deliverable: 1 }).current).toBe("open")
    expect(deriveSteps({ ...base, deliverable: 1 }).current).toBe("deliver")
    expect(deriveSteps(base).current).toBe("play")
  })

  it("carries counts for open and deliver", () => {
    const steps = deriveSteps({ ...base, boxesOwned: 2, deliverable: 5 }).steps
    expect(steps.find((s) => s.id === "open")).toMatchObject({ count: 2, done: false })
    expect(steps.find((s) => s.id === "deliver")).toMatchObject({ count: 5, done: false })
  })

  it("signed out: nothing is done and claim (sign in) is current", () => {
    const r = deriveSteps({ signedIn: false, canClaim: false, boxesOwned: 0, deliverable: 0 })
    expect(r.current).toBe("claim")
    expect(r.steps.every((s) => !s.done)).toBe(true)
  })
})
