import { expect, it } from "vitest"
import { fieldStats, nextAction } from "./lifecycle"
import type { TournamentDetailApi, TnMatchApi } from "@/services/api/boffmedia/tournamentsService"

const swiss = (played: number, rounds: number | null = null) => ({
  status: "live",
  format: "swiss",
  phases: [{ status: "live", format: "swiss", entrantCount: 8, rounds, view: { rounds: Array(played) } }],
}) as TournamentDetailApi
it("retains check-in attendance after a cut without counting eliminated players as active", () => {
  const participants = Array.from({ length: 8 }, (_, i) => ({
    checkedIn: true, status: i < 4 ? "active" : "eliminated", entryGaps: [],
  }))
  expect(fieldStats({ participants } as unknown as TournamentDetailApi)).toMatchObject({
    registered: 8, checkedIn: 8, active: 4, entered: 4,
  })
})

const done = [{ status: "completed" }] as TnMatchApi[]

it("offers the second round of an eight-player Swiss including legacy draws", () => {
  expect(nextAction(swiss(1), done)).toEqual({ kind: "generate", round: { next: 2, total: 3 } })
  expect(nextAction(swiss(3), done)).toEqual({ kind: "finalize" })
  expect(nextAction(swiss(3, 5), done)).toEqual({ kind: "generate", round: { next: 4, total: 5 } })
})

it("never suggests closing with a live or pending table", () => {
  for (const status of ["live", "pending"]) {
    expect(nextAction(swiss(3), [{ status, top: {}, bot: {} } as TnMatchApi])?.kind).not.toBe("finalize")
  }
})

it("moves a finished group stage to knockout generation", () => {
  const groups = { status: "live", format: "groups", phases: [] } as unknown as TournamentDetailApi
  expect(nextAction(groups, done)).toEqual({ kind: "generate" })
})
