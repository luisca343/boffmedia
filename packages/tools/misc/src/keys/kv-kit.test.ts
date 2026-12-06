import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { KvStatus, KvVia } from "./kv-kit"

describe("KvStatus", () => {
  it("draws an available key as an ok badge", () => {
    const html = renderToStaticMarkup(createElement(KvStatus, { given: false, label: "Available" }))
    expect(html).toContain("Available")
    expect(html).toMatch(/text-ok/)
  })

  it("draws a given key as a neutral badge, never ok", () => {
    const html = renderToStaticMarkup(createElement(KvStatus, { given: true, label: "Given" }))
    expect(html).toContain("Given")
    expect(html).not.toMatch(/text-ok/)
  })

  it("renders no hand-drawn caption sizes", () => {
    const html = renderToStaticMarkup(createElement(KvStatus, { given: false, label: "Available" }))
    expect(html).not.toMatch(/\btext-(?:8|9)\b/)
  })
})

describe("KvVia", () => {
  it("renders nothing for an empty source", () => {
    expect(renderToStaticMarkup(createElement(KvVia, { source: "  " }))).toBe("")
  })

  it("tones a raffle source accent and a manual one info", () => {
    expect(renderToStaticMarkup(createElement(KvVia, { source: "Sorteo Discord" }))).toMatch(/text-accent/)
    expect(renderToStaticMarkup(createElement(KvVia, { source: "Entrega manual" }))).toMatch(/text-info/)
  })
})
