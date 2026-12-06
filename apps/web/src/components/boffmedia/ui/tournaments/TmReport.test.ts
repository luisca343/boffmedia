import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { CHIP_FOCUS } from "@boffmedia/ui"
import { REPORT_PHASE_STATUS, STATUS_BADGE } from "../events/status-map"
import { REPORT_PHASE_BADGE, TmReportPhase, reportPickClasses } from "./TmReport"

describe("REPORT_PHASE_BADGE", () => {
  it("has the five phases with the plan's key and icon", () => {
    expect(REPORT_PHASE_BADGE).toEqual({
      verified: { key: "open", icon: "check" },
      awaiting: { key: "playing", icon: "clock" },
      dispute: { key: "cancelled", icon: "alert" },
      incoming: { key: "playing", icon: "clock" },
      edit: { key: "soon", icon: "edit" },
    })
  })

  it("keys equal REPORT_PHASE_STATUS", () => {
    for (const [phase, row] of Object.entries(REPORT_PHASE_BADGE)) expect(row.key).toBe(REPORT_PHASE_STATUS[phase])
  })
})

describe("TmReportPhase", () => {
  it("renders the status badge with a decorative icon and the label", () => {
    const html = renderToStaticMarkup(h(TmReportPhase, { phase: "awaiting", label: "Esperando" }))
    expect(html).toContain("bg-warn-tint")
    expect(html).toContain("Esperando")
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(STATUS_BADGE.playing.dot).toBe(true)
    expect(html).toContain("<i ")
  })
})

describe("reportPickClasses", () => {
  it("a selected win is ok, with the chip focus recipe", () => {
    const c = reportPickClasses(true, "win")
    expect(c).toContain("bg-ok-tint")
    expect(c).toContain("text-ok-fg")
    expect(c).not.toContain("bg-panel-2")
    for (const part of CHIP_FOCUS.split(" ")) expect(c).toContain(part)
    expect(c).toContain("flex-1")
  })
  it("a selected loss is bad", () => {
    const c = reportPickClasses(true, "loss")
    expect(c).toContain("bg-bad-tint")
    expect(c).not.toContain("bg-ok-tint")
  })
  it("centres its text (px-3 wins over the chip's left padding) and has a hover state", () => {
    const sel = reportPickClasses(true, "win")
    expect(sel).toContain("px-3")
    expect(sel).not.toContain("pl-[0.875rem]")
    expect(sel).toContain("enabled:cursor-pointer")
    const plain = reportPickClasses(false, "loss")
    expect(plain).toContain("enabled:hover:text-txt")
    expect(plain).toContain("enabled:hover:border-line-2")
    expect(sel).not.toContain("enabled:hover:text-txt")
  })
  it("unselected is the plain chip", () => {
    const c = reportPickClasses(false, "win")
    expect(c).not.toContain("bg-ok-tint")
    expect(c).toContain("text-txt-muted")
  })
})
