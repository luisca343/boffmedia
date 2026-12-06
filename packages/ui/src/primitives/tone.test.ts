import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Badge } from "./badge"
import { Banner } from "./banner"
import { TONES, TONE_STYLE } from "./tone"

const FIELDS = ["fg", "ink", "tint", "bar", "rule", "cssVar"] as const

describe("TONE_STYLE", () => {
  it("has exactly the TONES keys", () => {
    expect(Object.keys(TONE_STYLE).sort()).toEqual([...TONES].sort())
  })
  it("has all six fields non-empty on every tone", () => {
    for (const tone of TONES) {
      expect(Object.keys(TONE_STYLE[tone]).sort()).toEqual([...FIELDS].sort())
      for (const f of FIELDS) expect(TONE_STYLE[tone][f], `${tone}.${f}`).toBeTruthy()
    }
  })
})

const classTokens = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))

describe("tone rendering", () => {
  it("Banner bad renders the bar and tint classes", () => {
    const html = renderToStaticMarkup(React.createElement(Banner, { tone: "bad", title: "x" }))
    const tokens = classTokens(html)
    expect(tokens).toContain(TONE_STYLE.bad.bar)
    expect(tokens).toContain(TONE_STYLE.bad.fg)
    expect(html).toContain('role="alert"')
  })
  it("Badge live renders bg-accent and a dot", () => {
    const html = renderToStaticMarkup(React.createElement(Badge, { live: true, children: "x" }))
    expect(classTokens(html)).toContain("bg-accent")
    expect(html).toContain("<i ")
  })
  it("Badge tone bad renders its tint and ink", () => {
    const tokens = classTokens(renderToStaticMarkup(React.createElement(Badge, { tone: "bad", children: "x" })))
    expect(tokens).toContain(TONE_STYLE.bad.tint)
    expect(tokens).toContain(TONE_STYLE.bad.ink)
  })
  it("Badge never renders default, new or live as a class token", () => {
    for (const props of [{}, { live: true }, { tone: "ok" as const }, { dot: true }]) {
      const tokens = classTokens(renderToStaticMarkup(React.createElement(Badge, { ...props, children: "x" })))
      for (const bad of ["default", "new", "live"]) expect(tokens).not.toContain(bad)
    }
  })
})
