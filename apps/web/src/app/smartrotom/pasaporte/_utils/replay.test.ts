import { describe, expect, it } from "vitest"
import { participantName, replayFromAchievement, replayFromRow } from "./replay"

const log = (p1: string, p2: string, win?: string) =>
  [`|player|p1|${p1}|1|`, `|player|p2|${p2}|2|`, "|start", "|turn|1", ...(win ? [`|win|${win}`] : [])].join(
    "\n",
  )

describe("participantName", () => {
  it("cleans trainer, npc and plain names", () => {
    expect(participantName("player:abc-123:Hinoki")).toBe("Hinoki")
    expect(participantName("npc:Líder Gosli")).toBe("Líder Gosli")
    expect(participantName("Plain")).toBe("Plain")
    expect(participantName("")).toBe("")
  })
})

describe("replayFromAchievement", () => {
  it("reads both side names from the |player| lines (trainer and npc)", () => {
    const r = replayFromAchievement({
      replay: log("player:u1:Hinoki", "npc:Gosli", "player:u1:Hinoki"),
      team: "[]",
    })
    expect(r?.side1).toBe("Hinoki")
    expect(r?.side2).toBe("Gosli")
  })

  it("takes the winner index from |win|, whichever form the name is written in", () => {
    expect(replayFromAchievement({ replay: log("player:u1:Hinoki", "npc:Gosli", "Hinoki") })?.winner).toBe(1)
    expect(replayFromAchievement({ replay: log("player:u1:Hinoki", "npc:Gosli", "Gosli") })?.winner).toBe(2)
    expect(replayFromAchievement({ replay: log("player:u1:Hinoki", "npc:Gosli", "npc:Gosli") })?.winner).toBe(
      2,
    )
    expect(replayFromAchievement({ replay: log("player:u1:Hinoki", "npc:Gosli") })?.winner).toBe(0)
    expect(replayFromAchievement({ replay: log("a", "b", "someone else") })?.winner).toBe(0)
  })

  it("is null for an empty or missing replay", () => {
    expect(replayFromAchievement({ replay: "" })).toBeNull()
    expect(replayFromAchievement({ replay: "   " })).toBeNull()
    expect(replayFromAchievement({ replay: null })).toBeNull()
    expect(replayFromAchievement({})).toBeNull()
  })

  it("passes the achievement's team through as team1", () => {
    const team = JSON.stringify([{ name: "Rotom" }])
    const r = replayFromAchievement({ replay: log("a", "b"), team })
    expect(r?.team1).toBe(team)
    expect(r?.team2).toBe("")
    expect(replayFromAchievement({ replay: log("a", "b") })?.team1).toBe("")
  })

  it("keeps the transcript and dates it from completedAt", () => {
    const r = replayFromAchievement({ replay: log("a", "b"), completedAt: "2026-09-04T10:00:00.000Z" })
    expect(r?.replay).toContain("|start")
    expect(r?.createdAt).toBe("2026-09-04T10:00:00.000Z")
  })
})

describe("replayFromRow", () => {
  it("turns the winner's name into 1 / 2", () => {
    const base = { side1: "player:u1:Hinoki", side2: "Rival", replay: log("x", "y") }
    expect(replayFromRow({ ...base, winner: "Hinoki" })?.winner).toBe(1)
    expect(replayFromRow({ ...base, winner: "Rival" })?.winner).toBe(2)
    expect(replayFromRow({ ...base, winner: "Nobody" })?.winner).toBe(0)
  })

  it("is null without a transcript", () => {
    expect(replayFromRow({ side1: "a", side2: "b", replay: "" })).toBeNull()
  })
})
