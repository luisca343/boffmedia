import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { TxSection } from "../tools/TxSection"
import { PackCard } from "./PackCard"
import { SERVER_STATUS_TONE, ServerStatus } from "./ServerStatus"

const h = React.createElement
const render = (el: React.ReactElement) => renderToStaticMarkup(el)

describe("ServerStatus", () => {
  it("maps each state to its tone", () => {
    expect(SERVER_STATUS_TONE).toEqual({ online: "ok", offline: "bad", unknown: "neutral" })
  })

  it("online: ok bar and ok text", () => {
    const html = render(h(ServerStatus, { status: "online", label: "Online" }))
    expect(html).toContain("bg-ok")
    expect(html).toContain("text-ok")
    expect(html).not.toContain("border-l-[3px]")
  })

  it("offline: bad bar and bad text", () => {
    const html = render(h(ServerStatus, { status: "offline", label: "Offline" }))
    expect(html).toContain("bg-bad")
    expect(html).toContain("text-bad")
    expect(html).not.toContain("border-l-[3px]")
  })

  it("unknown: neutral bar and muted text", () => {
    const html = render(h(ServerStatus, { label: "?" }))
    expect(html).toContain("bg-line-dim")
    expect(html).toContain("text-txt-muted")
    expect(html).not.toContain("border-l-[3px]")
  })
})

describe("PackCard", () => {
  const base = { title: "Pack", actions: h("span", null, "go"), menu: h("span", null, "more") }

  it("with onOpen: one overlay button labelled by the title, no role=button", () => {
    const html = render(h(PackCard, { ...base, onOpen: () => {} }))
    expect(html).not.toContain('role="button"')
    expect(html.match(/<button/g)).toHaveLength(1)
    const labelled = html.match(/aria-labelledby="([^"]+)"/)
    expect(labelled).not.toBeNull()
    expect(html).toContain(`id="${labelled![1]}"`)
    expect(html).toContain("z-local-2")
  })

  it("without onOpen: no overlay button", () => {
    const html = render(h(PackCard, base))
    expect(html).not.toContain("<button")
    expect(html).not.toContain("aria-labelledby")
  })
})

describe("TxSection", () => {
  it("renders description and no legacy classes", () => {
    const html = render(h(TxSection, { title: "T", description: "Desc", count: 3, children: "body" }))
    expect(html).toContain("Desc")
    expect(html).not.toContain("mono-label")
    expect(html).not.toContain("text-signal")
  })
})
