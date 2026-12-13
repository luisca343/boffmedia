import { describe, expect, it } from "vitest"
import type { ClassRung } from "../_types"
import { leafSteps, nextSteps, slipSteps, type NextStep, type NextStepsInput } from "./nextSteps"

// A fixture ladder, not the production thresholds.
const CLASSES: ClassRung[] = [
  { key: "novato", min: 0 },
  { key: "entrenador", min: 10 },
  { key: "veterano", min: 30 },
]

const SEASON_LADDER = [
  { key: "bronce", name: "Bronce", minLp: 0 },
  { key: "plata", name: "Plata", minLp: 100 },
]

const badge = (id: string, done: boolean) => ({ id, name: `Medalla ${id}`, done })

function input(over: Partial<NextStepsInput> = {}): NextStepsInput {
  return {
    circuits: [
      {
        name: "Fukitsu",
        badges: [badge("f1", true), badge("f2", false), badge("f3", false), badge("f4", false)],
      },
      { name: "Narukami", badges: [badge("n1", true), badge("n2", true), badge("n3", false)] },
      { name: "Akina", badges: [badge("a1", false), badge("a2", false)] },
    ],
    season: {
      name: "Ciclo de Otoño",
      endsAt: "2027-01-18",
      standing: { battles: 12, lp: 45, tierKey: "bronce" },
      ladder: SEASON_LADDER,
    },
    logros: [
      { id: "k1", name: "Mil derrotados", completed: false, progress: 250, target: 1000 },
      { id: "k2", name: "Cien capturas", completed: false, progress: 90, target: 100 },
      { id: "k3", name: "Sin empezar", completed: false, progress: 0, target: 50 },
      { id: "k4", name: "Hecho", completed: true, progress: 10, target: 10 },
      { id: "k5", name: "Una vez", completed: false, progress: 0, target: 1 },
    ],
    completionPct: 12,
    classLadder: CLASSES,
    ...over,
  }
}

const kinds = (steps: NextStep[]) => steps.map((s) => s.kind)

describe("nextSteps — ordering", () => {
  it("circuit, rank, logros by ratio, then class", () => {
    const steps = nextSteps(input())
    expect(kinds(steps)).toEqual(["circuit", "rank", "logro", "logro", "class"])
  })

  it("picks the closest unfinished circuit and names its next badge", () => {
    const [circuit] = nextSteps(input())
    expect(circuit).toMatchObject({
      kind: "circuit",
      circuit: "Narukami",
      sealId: "n3",
      done: 2,
      total: 3,
      pct: 67,
      last: true,
      jump: { type: "ficha", id: "n3", chapter: "medallas" },
    })
  })

  it("skips finished circuits and yields no circuit step when all are done", () => {
    const done = nextSteps(input({ circuits: [{ name: "X", badges: [badge("x1", true)] }] }))
    expect(kinds(done)).not.toContain("circuit")
    expect(kinds(nextSteps(input({ circuits: [] })))).not.toContain("circuit")
  })

  it("orders in-progress logros by how close they are and ignores empty or finished ones", () => {
    const logros = nextSteps(input()).filter((s) => s.kind === "logro")
    expect(logros.map((s) => (s.kind === "logro" ? s.id : ""))).toEqual(["k2", "k1"])
    expect(logros[0]).toMatchObject({ pct: 90, jump: { type: "ficha", id: "k2", chapter: "logros" } })
  })
})

describe("nextSteps — season", () => {
  it("rank step carries the missing LP and the wins it takes", () => {
    const rank = nextSteps(input()).find((s) => s.kind === "rank")
    expect(rank).toMatchObject({
      nextName: "Plata",
      missingLp: 55,
      winsNeeded: 3,
      jump: { type: "chapter", chapter: "temporada" },
    })
  })

  it("no battle yet gives the first-battle step instead", () => {
    const steps = nextSteps(
      input({ season: { name: "Ciclo", endsAt: null, standing: null, ladder: SEASON_LADDER } }),
    )
    expect(steps.find((s) => s.kind === "firstBattle")).toMatchObject({ seasonName: "Ciclo", endsAt: null })
    expect(kinds(steps)).not.toContain("rank")
    const zero = nextSteps(
      input({
        season: { name: "C", standing: { battles: 0, lp: 0, tierKey: "bronce" }, ladder: SEASON_LADDER },
      }),
    )
    expect(kinds(zero)).toContain("firstBattle")
  })

  it("at max rank, or with no season, there is no season step", () => {
    const top = nextSteps(
      input({
        season: { name: "C", standing: { battles: 9, lp: 150, tierKey: "plata" }, ladder: SEASON_LADDER },
      }),
    )
    expect(kinds(top)).not.toContain("rank")
    expect(kinds(top)).not.toContain("firstBattle")
    expect(kinds(nextSteps(input({ season: null })))).not.toContain("rank")
  })
})

describe("nextSteps — class", () => {
  it("is drawn from the profile ladder", () => {
    const step = nextSteps(input()).find((s) => s.kind === "class")
    expect(step).toMatchObject({ nextKey: "veterano", at: 30 })
  })

  it("is absent on the top class", () => {
    expect(kinds(nextSteps(input({ completionPct: 80 })))).not.toContain("class")
  })
})

describe("caps", () => {
  const steps = nextSteps(input())

  it("the cover slip shows 3 steps, 2 when compact", () => {
    expect(steps.length).toBeGreaterThan(3)
    expect(slipSteps(steps, "wide")).toHaveLength(3)
    expect(slipSteps(steps, "narrow")).toHaveLength(3)
    expect(slipSteps(steps, "phone")).toHaveLength(3)
    expect(slipSteps(steps, "compact")).toHaveLength(2)
  })

  it("the index leaf shows 5 / 5 / 3 / 5", () => {
    const many: NextStep[] = Array.from({ length: 8 }, (_, i) => ({
      kind: "logro",
      id: `k${i}`,
      name: "x",
      description: "",
      tier: null,
      progress: 1,
      target: 2,
      pct: 50,
      jump: { type: "ficha", id: `k${i}`, chapter: "logros" },
    }))
    expect(leafSteps(many, "wide")).toHaveLength(5)
    expect(leafSteps(many, "narrow")).toHaveLength(5)
    expect(leafSteps(many, "compact")).toHaveLength(3)
    expect(leafSteps(many, "phone")).toHaveLength(5)
  })
})
