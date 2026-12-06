import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { TN_STATUS_TONE } from "../tournaments/tn-status"
import { EventStatusChip, StatusChip } from "./EventStatusChip"
import {
  EVENT_STATUS,
  JOB_STATUS,
  KEY_STATUS,
  MEMBER_STATUS,
  RANDOMIZER_STATUS,
  RANDOMLOCKE_STATUS,
  REPORT_PHASE_STATUS,
  STATUS_BADGE,
  statusBadge,
  type StatusKey,
} from "./status-map"

// The plan's status_map table, row by row (phase 3). A change to a mapping fails here first.
const SHARED: [StatusKey, string, boolean, boolean][] = [
  ["live", "accent", true, true],
  ["open", "ok", false, false],
  ["soon", "info", false, false],
  ["playing", "warn", false, true],
  ["finished", "neutral", false, false],
  ["cancelled", "bad", false, false],
  ["tag", "accent", false, false],
]

const DOMAINS: [string, Record<string, StatusKey>, Record<string, StatusKey>][] = [
  ["event", EVENT_STATUS, { active: "live", upcoming: "soon", completed: "finished" }],
  [
    "tournament",
    TN_STATUS_TONE,
    { live: "live", registration: "open", upcoming: "soon", completed: "finished", cancelled: "cancelled", draft: "finished" },
  ],
  ["randomizer config", RANDOMIZER_STATUS, { draft: "finished", open: "open", closed: "soon", published: "tag" }],
  ["randomlocke assignment", RANDOMLOCKE_STATUS, { pending: "finished", claimed: "soon", patched: "open", verified: "open" }],
  ["admin job", JOB_STATUS, { idle: "finished", queued: "soon", running: "playing", done: "open", error: "cancelled", cancelled: "finished" }],
  ["report phase", REPORT_PHASE_STATUS, { verified: "open", awaiting: "playing", dispute: "cancelled", incoming: "playing", edit: "soon" }],
  ["key", KEY_STATUS, { available: "open", given: "finished" }],
]

describe("STATUS_BADGE", () => {
  it.each(SHARED)("%s -> %s (live %s, dot %s)", (key, tone, live, dot) => {
    const b = STATUS_BADGE[key]
    expect(b.tone).toBe(tone)
    expect(!!b.live).toBe(live)
    expect(!!b.dot).toBe(dot)
    expect(statusBadge(key)).toBe(b)
  })

  it("has exactly the seven keys", () => {
    expect(Object.keys(STATUS_BADGE).sort()).toEqual(["cancelled", "finished", "live", "open", "playing", "soon", "tag"])
  })

  it("only live is live", () => {
    expect(Object.entries(STATUS_BADGE).filter(([, b]) => b.live).map(([k]) => k)).toEqual(["live"])
  })
})

describe("statusBadge", () => {
  it("falls back to finished (neutral) for an unknown, empty or inherited key", () => {
    for (const k of ["nope", "", null, undefined, "toString", "constructor", "__proto__"]) {
      expect(statusBadge(k)).toBe(STATUS_BADGE.finished)
    }
    expect(statusBadge("nope").live).toBeUndefined()
  })
})

describe("domain maps", () => {
  it.each(DOMAINS)("%s", (_name, actual, expected) => {
    expect({ ...actual }).toEqual(expected)
  })

  it("every domain value is a StatusKey", () => {
    for (const [, map] of DOMAINS) for (const v of Object.values(map)) expect(STATUS_BADGE[v]).toBeDefined()
  })

  it("member: active is open plus a dot, muted warn, banned bad", () => {
    expect(MEMBER_STATUS.active).toEqual({ tone: "ok", dot: true })
    expect(MEMBER_STATUS.muted).toEqual({ tone: "warn" })
    expect(MEMBER_STATUS.banned).toEqual({ tone: "bad" })
    expect(STATUS_BADGE.open.dot).toBeUndefined()
  })
})

describe("EventStatusChip", () => {
  it("live renders the solid accent badge with the pulse, and no text-9", () => {
    const html = renderToStaticMarkup(h(StatusChip, { tone: "live", label: "En directo" }))
    expect(html).toContain("bg-accent")
    expect(html).toContain("animate-[bm-pulse")
    expect(html).not.toContain("text-9")
    expect(html).toContain("En directo")
  })

  it("maps an event status through EVENT_STATUS", () => {
    expect(renderToStaticMarkup(h(EventStatusChip, { status: "active", label: "x" }))).toContain("bg-accent")
    expect(renderToStaticMarkup(h(EventStatusChip, { status: "upcoming", label: "x" }))).toContain("bg-info-tint")
    expect(renderToStaticMarkup(h(EventStatusChip, { status: "completed", label: "x" }))).toContain("bg-neutral-tint")
  })

  it("size lg renders the lg badge; sm renders md", () => {
    const lg = renderToStaticMarkup(h(StatusChip, { tone: "open", label: "x", size: "lg" }))
    expect(lg).toContain("h-7")
    const sm = renderToStaticMarkup(h(StatusChip, { tone: "open", label: "x", size: "sm" }))
    expect(sm).toBe(renderToStaticMarkup(h(StatusChip, { tone: "open", label: "x" })))
  })

  it("an unknown tone is neutral, never live", () => {
    const html = renderToStaticMarkup(h(StatusChip, { tone: "bogus" as StatusKey, label: "x" }))
    expect(html).toContain("bg-neutral-tint")
    expect(html).not.toContain("bg-accent")
  })
})
