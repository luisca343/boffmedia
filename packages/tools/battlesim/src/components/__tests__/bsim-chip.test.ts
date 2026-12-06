import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { BsimChip, type BsimChipTone } from "../bsim-kit"

const html = (tone: BsimChipTone, props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(BsimChip, { tone, children: "Label", ...props }))

describe("BsimChip", () => {
  it("passes ok / warn / bad / accent / neutral / info straight to the Badge tones", () => {
    expect(html("ok")).toContain("bg-ok-tint")
    expect(html("warn")).toContain("bg-warn-tint")
    expect(html("bad")).toContain("bg-bad-tint")
    expect(html("accent")).toContain("bg-accent-tint")
    expect(html("neutral")).toContain("bg-neutral-tint")
    expect(html("info")).toContain("bg-info-tint")
  })

  it("pulses the dot only when asked: checking is neutral plus pulse", () => {
    expect(html("neutral")).not.toContain("bm-pulse")
    const checking = html("neutral", { pulse: true })
    expect(checking).toContain("bg-neutral-tint")
    expect(checking).toContain("bm-pulse")
  })

  it("draws the dot by default and drops it for an icon or dot={false}", () => {
    expect(html("ok")).toContain("rounded-full")
    expect(html("ok", { dot: false })).not.toContain("rounded-full")
    expect(html("ok", { icon: "globe" })).not.toContain("rounded-full")
  })

  it("renders a button with a focus ring only when it has onClick", () => {
    expect(html("ok")).not.toContain("<button")
    const clickable = html("ok", { onClick: () => {}, title: "Details" })
    expect(clickable).toContain("<button")
    expect(clickable).toContain("focus-ring")
    expect(clickable).toContain('title="Details"')
  })

  it("keeps no hand-drawn cut or sub-10px caption in its markup", () => {
    for (const tone of ["ok", "warn", "bad", "info", "neutral", "accent"] as const) {
      const out = html(tone, { size: "xs" })
      expect(out).not.toContain("[--cut:")
      expect(out).not.toContain("text-9")
    }
  })

  it("sizes xs and sm as the compact badge and md as the large one", () => {
    expect(html("ok", { size: "xs" })).toContain("h-[1.375rem]")
    expect(html("ok", { size: "sm" })).toContain("h-[1.375rem]")
    expect(html("ok", { size: "md" })).toContain("h-7")
  })
})
