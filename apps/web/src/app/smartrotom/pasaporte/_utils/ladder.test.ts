import { describe, expect, it } from "vitest"
import type { ClassRung } from "../_types"
import { classFor, classProgress, nextClass, seasonProgress } from "./ladder"

// A FIXTURE ladder: deliberately not the production thresholds, so a hard-coded 15/40/70/90
// anywhere in ladder.ts would fail these tests.
const FIXTURE: ClassRung[] = [
  { key: "novato", min: 0 },
  { key: "entrenador", min: 10 },
  { key: "veterano", min: 30 },
  { key: "elite", min: 60 },
  { key: "maestro", min: 95 },
]

describe("classFor / nextClass", () => {
  it("picks the highest rung reached, on both sides of each boundary", () => {
    expect(classFor(0, FIXTURE)?.key).toBe("novato")
    expect(classFor(9, FIXTURE)?.key).toBe("novato")
    expect(classFor(10, FIXTURE)?.key).toBe("entrenador")
    expect(classFor(29, FIXTURE)?.key).toBe("entrenador")
    expect(classFor(30, FIXTURE)?.key).toBe("veterano")
    expect(classFor(94, FIXTURE)?.key).toBe("elite")
    expect(classFor(95, FIXTURE)?.key).toBe("maestro")
    expect(classFor(100, FIXTURE)?.key).toBe("maestro")
  })

  it("does not depend on the order the ladder arrives in", () => {
    const shuffled = [FIXTURE[3], FIXTURE[0], FIXTURE[4], FIXTURE[2], FIXTURE[1]]
    expect(classFor(31, shuffled)?.key).toBe("veterano")
    expect(nextClass(31, shuffled)?.key).toBe("elite")
  })

  it("nextClass is the rung above, and null on the top class", () => {
    expect(nextClass(0, FIXTURE)?.key).toBe("entrenador")
    expect(nextClass(10, FIXTURE)?.key).toBe("veterano")
    expect(nextClass(94, FIXTURE)?.key).toBe("maestro")
    expect(nextClass(95, FIXTURE)).toBeNull()
    expect(nextClass(100, FIXTURE)).toBeNull()
  })

  it("an empty ladder has no class and no next", () => {
    expect(classFor(50, [])).toBeNull()
    expect(nextClass(50, [])).toBeNull()
  })

  it("classProgress runs toward the next rung and sits at 100 on the top class", () => {
    expect(classProgress(15, FIXTURE)).toBe(50)
    expect(classProgress(0, FIXTURE)).toBe(0)
    expect(classProgress(100, FIXTURE)).toBe(100)
  })
})

describe("seasonProgress", () => {
  const LADDER = [
    { key: "bronce", name: "Bronce", minLp: 0 },
    { key: "plata", name: "Plata", minLp: 100 },
    { key: "oro", name: "Oro", minLp: 300 },
  ]

  it("reports the next rung, the missing LP and ceil(N/20) wins", () => {
    const p = seasonProgress({ lp: 45, tierKey: "bronce" }, LADDER)
    expect(p.next?.key).toBe("plata")
    expect(p.missingLp).toBe(55)
    expect(p.winsNeeded).toBe(3)
    expect(p.pct).toBe(45)
    expect(p.maxRank).toBe(false)
    expect(p.currentIndex).toBe(0)
  })

  it("prefers the API's nextAt over the ladder when it sends one", () => {
    const p = seasonProgress({ lp: 100, tierKey: "plata", nextAt: 320 }, LADDER)
    expect(p.missingLp).toBe(220)
    expect(p.winsNeeded).toBe(11)
  })

  it("flags max rank and reports nothing missing", () => {
    const p = seasonProgress({ lp: 450, tierKey: "oro", nextAt: 0 }, LADDER)
    expect(p.maxRank).toBe(true)
    expect(p.next).toBeNull()
    expect(p.missingLp).toBe(0)
    expect(p.winsNeeded).toBe(0)
    expect(p.pct).toBe(100)
  })

  it("an unknown tier is neither a rank nor max rank", () => {
    const p = seasonProgress({ lp: 10, tierKey: "x" }, LADDER)
    expect(p.currentIndex).toBe(-1)
    expect(p.maxRank).toBe(false)
    expect(p.next).toBeNull()
  })
})
