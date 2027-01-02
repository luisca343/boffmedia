import { expect, it } from "vitest"
import type { Job } from "@/app/smartrotom/trabajos/_utils/job"
import { movesOf, stepsOf } from "./steps"

const job = (over: Partial<Job>): Job => ({ kind: "parcel", id: "a", from: "hanakko", to: "sakura", stage: 0, next: { site: "hanakko", at: null }, returning: false, pay: 180, vehicle: "vespiquen", waiting: false, until: null, moves: [], ...over })
const line = (j: Job) => stepsOf(j).map((s) => `${s.id} ${s.site} ${s.state}`)

it("takes a parcel to its town and leaves the bike there", () => {
  expect(line(job({ stage: 1 }))).toEqual(["pick hanakko done", "drop sakura now", "park sakura later"])
})

it("takes a returned parcel, and the bike, back to where they came from", () => {
  expect(line(job({ stage: 1, returning: true }))).toEqual(["pick hanakko done", "back hanakko now", "park hanakko later"])
  expect(line(job({ stage: 2, returning: true }))).toEqual(["pick hanakko done", "back hanakko done", "park hanakko now"])
})

it("has no vehicle to leave after a cargo, and waits for the answer of a contract", () => {
  expect(line(job({ kind: "freight", stage: 1 }))).toEqual(["load hanakko done", "deliver sakura now"])
  expect(line(job({ kind: "contract", stage: 2 }))).toEqual(["load hanakko done", "deliver sakura done", "answer sakura now"])
})

it("keeps the way out and the moves about one lot apart from the main one", () => {
  const load = { cmd: "load:a", move: "load" as const }
  const cancel = { cmd: "cancel:a", move: "cancel" as const }
  expect(movesOf(job({ moves: [cancel, load] }))).toEqual({ main: load, rest: [], leave: cancel })
  const lot = { cmd: "private:deliver:a:1:0", move: "deliver" as const, lot: 1 }
  expect(movesOf(job({ kind: "contract", moves: [lot] }))).toEqual({ main: null, rest: [lot], leave: null })
})
