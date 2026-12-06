import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { configureUi } from "../i18n"
import { messages } from "../messages"
import { SRT_STATUS_BADGE, SrtOrganizer, SrtStatusChip, SrtTicketMeter } from "./SrtAtoms"
import { SrtNumberStepper } from "./SrtNumberStepper"
import { srtStatus, type SrtStatusKey, type Sorteo } from "./giveaways-util"

const h = React.createElement
const render = (el: React.ReactElement) => renderToStaticMarkup(el)

function lookup(tree: unknown, key: string): string {
  let node = tree as Record<string, unknown> | string | undefined
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return key
    node = node[part] as Record<string, unknown> | string | undefined
  }
  return typeof node === "string" ? node : key
}

beforeEach(() => {
  configureUi({ useTranslateRoot: () => (k: string) => lookup(messages.es, k) })
})
afterEach(() => {
  configureUi({ useTranslateRoot: () => (k: string) => k })
})

const chip = (key: SrtStatusKey, size?: "lg") => render(h(SrtStatusChip, { status: { key }, size }))

describe("SrtStatusChip", () => {
  it("active: ok tint with a static dot", () => {
    const html = chip("active")
    expect(SRT_STATUS_BADGE.active).toEqual({ tone: "ok", dot: true })
    expect(html).toContain("bg-ok-tint")
    expect(html).toContain("<i")
    expect(html).not.toContain("animate-")
  })
  it("upcoming: info tint, no dot", () => {
    const html = chip("upcoming")
    expect(html).toContain("bg-info-tint")
    expect(html).not.toContain("<i")
  })
  it("ended (drawing in progress): warn tint with a static dot, not neutral", () => {
    const html = chip("ended")
    expect(SRT_STATUS_BADGE.ended).toEqual({ tone: "warn", dot: true })
    expect(html).toContain("bg-warn-tint")
    expect(html).not.toContain("bg-neutral-tint")
    expect(html).toContain("<i")
    expect(html).not.toContain("animate-")
  })
  it("announced: accent tint", () => {
    const html = chip("announced")
    expect(html).toContain("bg-accent-tint")
    expect(html).not.toContain("<i")
  })
  it("size lg uses the h-7 badge", () => {
    expect(chip("active", "lg")).toContain("h-7")
    expect(chip("active")).not.toContain("h-7")
  })
})

describe("srtStatus", () => {
  it("returns only a key", () => {
    const g = {
      startDate: "2026-07-01T00:00:00",
      endDate: "2026-07-05T00:00:00",
      winner: null,
    } as unknown as Sorteo
    const status = srtStatus(g)
    expect(status).toEqual({ key: "ended" })
    expect(Object.keys(status)).toEqual(["key"])
  })
})

describe("SrtNumberStepper", () => {
  const stepper = (props: Record<string, unknown> = {}) => render(h(SrtNumberStepper, { value: 1, onChange: () => {}, ...props }))
  it("translates the default button names and sits on the control scale", () => {
    const html = stepper()
    expect(html).toContain('aria-label="Reducir"')
    expect(html).toContain('aria-label="Aumentar"')
    expect(html).toContain("h-control-sm")
    expect(html).toContain("focus-inset")
    expect(html).toContain("disabled:opacity-disabled")
  })
  it("explicit labels win", () => {
    expect(stepper({ lessLabel: "Menos" })).toContain('aria-label="Menos"')
  })
})

describe("SrtTicketMeter", () => {
  it("renders the shared progressbar and no private gradient", () => {
    const html = render(h(SrtTicketMeter, { tickets: 3, max: 10 }))
    expect(html).toContain('role="progressbar"')
    expect(html.match(/repeating-linear-gradient/g)?.length ?? 0).toBe(1) // Progress's own fill
    expect(html).toContain('aria-valuenow="30"')
  })
})

describe("SrtOrganizer", () => {
  it("the seal keeps its clip: cut-seal with the seal-4 rung", () => {
    const html = render(h(SrtOrganizer, { organizer: { kind: "boffmedia", name: "Boff", avatar: "B" } as never }))
    expect(html).toContain("cut-seal")
    expect(html).toContain("seal-4")
  })
})
