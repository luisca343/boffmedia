import { describe, it, expect } from "vitest"
import { statusBadge } from "../events/status-map"
import { TN_STATUS_TONE, sortTournaments, tnPhaseOfLife } from "./tn-status"

describe("tnPhaseOfLife", () => {
  it("splits registration by whether sign-ups are open", () => {
    expect(tnPhaseOfLife("registration", true)).toBe("registration")
    expect(tnPhaseOfLife("registration", false)).toBe("upcoming")
    expect(tnPhaseOfLife("registration", undefined)).toBe("registration")
  })
  it("passes the other statuses through and maps unknowns to draft", () => {
    expect(tnPhaseOfLife("live")).toBe("live")
    expect(tnPhaseOfLife("completed")).toBe("completed")
    expect(tnPhaseOfLife("cancelled")).toBe("cancelled")
    expect(tnPhaseOfLife("weird")).toBe("draft")
  })
})

describe("calendar path: registration closed, not started", () => {
  it("is never draft: it reads as soon (blue)", () => {
    const phase = tnPhaseOfLife("registration", false)
    expect(phase).not.toBe("draft")
    expect(TN_STATUS_TONE[phase]).toBe("soon")
    expect(statusBadge(TN_STATUS_TONE[phase]).tone).toBe("info")
  })
  it("a derived phase fed back as a raw status falls to draft (why the chip takes the raw status)", () => {
    expect(tnPhaseOfLife("upcoming")).toBe("draft")
  })
})

describe("sortTournaments", () => {
  const mk = (id: string, status: string, startDate: string | null, extra: object = {}) => ({
    id,
    status,
    startDate,
    endDate: null as string | null,
    registrationOpen: true,
    ...extra,
  })

  it("orders live → registration → upcoming → finished", () => {
    const out = sortTournaments([
      mk("done", "completed", "2026-01-01"),
      mk("soon", "registration", "2026-12-20", { registrationOpen: false }),
      mk("open", "registration", "2026-12-24"),
      mk("live", "live", "2026-12-01"),
    ])
    expect(out.map((x) => x.id)).toEqual(["live", "open", "soon", "done"])
  })

  it("soonest first ahead, most recent first in the archive, undated last", () => {
    const out = sortTournaments([
      mk("r-late", "registration", "2026-12-30"),
      mk("r-none", "registration", null),
      mk("r-early", "registration", "2026-12-10"),
      mk("c-old", "completed", "2025-01-01"),
      mk("c-new", "completed", "2026-11-01"),
    ])
    expect(out.map((x) => x.id)).toEqual(["r-early", "r-late", "r-none", "c-new", "c-old"])
  })

  it("does not mutate its input", () => {
    const input = [mk("b", "completed", null), mk("a", "live", null)]
    sortTournaments(input)
    expect(input.map((x) => x.id)).toEqual(["b", "a"])
  })
})
