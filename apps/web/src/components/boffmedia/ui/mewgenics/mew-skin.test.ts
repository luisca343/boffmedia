import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { MewButton, MewIconButton, MewTag } from "../../../../../../../packages/tools/mewgenics/src/mew-kit"

// Node-only: the parchment skin is a stylesheet plus three tiny components, so the
// guards read the CSS as text and render the components to static markup.
const CSS = readFileSync(resolve(__dirname, "../../../../../../../packages/tools/mewgenics/src/mew-skin.css"), "utf8")

// Every `--mwp-*` declaration the skin shipped before phase 4. They stay byte-identical:
// the owner's rule is that the Mewgenics parchment stays.
const PALETTE_LINES: string[] = [
  "--mwp-hard: 0 4px 0 rgba(0,0,0,0.35);",
  "--mwp-paper: #f2e9d3;",
  "--mwp-paper-2: #eadfc4;",
  "--mwp-paper-3: #dccdaa;",
  "--mwp-good: #47823f;",
  "--mwp-warn: #a86f14;",
  "--mwp-bad: #bf3333;",
  "--mwp-paper-good: #dcebcf;",
  "--mwp-paper-warn: #f4e3bd;",
  "--mwp-paper-bad: #f3cfc9;",
  "--mwp-paper-good-light: #e4eed6;",
  "--mwp-paper-bad-light: #f6d9d3;",
  "--mwp-shadow-lg: rgba(0,0,0,0.4);",
  "--mwp-shadow-md: rgba(0,0,0,0.35);",
  "--mwp-shadow-sm: rgba(0,0,0,0.3);",
  "--mwp-shadow-xs: rgba(0,0,0,0.28);",
  "--mwp-shadow-pop: rgba(0,0,0,0.22);",
  "--mwp-fs-tiny: 10.5px;",
  "--mwp-fs-small: 11px;",
  "--mwp-fs-body: 12.5px;",
  "--mwp-fs-lead: 14px;",
  "--mwp-fs-title: 25px;",
  "--mwp-night: var(--base-deep, #0b0d11);",
  "--mwp-night-2: var(--base-2, #12151b);",
  "--mwp-night-3: var(--panel, #181c24);",
  "--mwp-nline: var(--line, #2a3140);",
  "--mwp-cream: var(--txt, #f2f4f8);",
  "--mwp-cream-dim: var(--txt-muted, #9aa3b2);",
  "--mwp-ink: #191d24;",
  "--mwp-ink-soft: #5f6774;",
  "--mwp-ink-line: rgba(25,29,36,0.32);",
  "--mwp-red: var(--accent, #ff5c0a);",
  "--mwp-red-deep: #b23c00;",
  "--mwp-pink: var(--accent-bright, #ff7a33);",
  "--mwp-tape: rgba(140,148,162,0.26);",
  "--mwp-bg-glow: #161a22;",
  "--mwp-bg-deep: #050709;",
  "--mwp-night: #191322;",
  "--mwp-night-2: #201a2e;",
  "--mwp-night-3: #2a2240;",
  "--mwp-nline: #3a2f55;",
  "--mwp-cream: #f0e7d4;",
  "--mwp-cream-dim: #a89bbd;",
  "--mwp-ink: #33253d;",
  "--mwp-ink-soft: #6e6078;",
  "--mwp-ink-line: rgba(51,37,61,0.32);",
  "--mwp-red: #d13a50;",
  "--mwp-red-deep: #97223a;",
  "--mwp-pink: #ef7d9d;",
  "--mwp-tape: rgba(245,238,220,0.28);",
  "--mwp-bg-glow: #161a22;",
  "--mwp-bg-deep: #050709;",
  "--mwp-scrim: rgba(0, 0, 0, 0.85);",
  "--mwp-tape-light: rgba(255, 255, 255, 0.35);",
  "--mwp-tape-light-bright: rgba(255, 255, 255, 0.4);",
  "--mwp-highlight-light: rgba(255, 255, 255, 0.5);",
  "--mwp-shadow-ink-drop: rgba(51, 37, 61, 0.35);",
  "--mwp-grain: none;",
  "--mwp-grain-wash: 93%;",
  "--mwp-accent: #2fb3a8;",
  "--mwp-tab-shift: 13px;",
]
const KEYFRAMES = ["@keyframes mew-spin", "@keyframes mew-fade-rise", "@keyframes mew-card-stagger", "@keyframes mew-wobble-pop", "@keyframes mew-scale-in"]

describe("mew-skin.css", () => {
  const lines = new Set(CSS.split("\n").map((l) => l.trim()))

  it("keeps every recorded palette line", () => {
    for (const l of PALETTE_LINES) expect(lines.has(l), l).toBe(true)
  })

  it("keeps every @keyframes block", () => {
    for (const k of KEYFRAMES) expect(CSS.includes(k), k).toBe(true)
  })

  it("adds the three ink variants for text", () => {
    expect(lines.has("--mwp-good-ink: #35602f;")).toBe(true)
    expect(lines.has("--mwp-warn-ink: #764e0e;")).toBe(true)
    expect(lines.has("--mwp-bad-ink: #a12b2b;")).toBe(true)
  })

  it("uses one transition duration (140ms)", () => {
    const durations = [...CSS.matchAll(/transition:[^;]*;/g)].flatMap((m) => [...m[0].matchAll(/(\d+)ms/g)].map((d) => d[1]))
    expect(durations.length).toBeGreaterThan(0)
    expect(new Set(durations)).toEqual(new Set(["140"]))
  })

  it("keeps controls on the 32 / 40 / 48 ladder", () => {
    expect(CSS).not.toMatch(/(?:min-)?height:\s*2\.(?:25|75)rem/)
    expect(CSS).not.toMatch(/\.mew-fiche__action\s*\{[^}]*2\.75rem/)
    expect(CSS).toMatch(/\.mew-icon-button--sm\s*\{\s*width: 2rem;\s*height: 2rem;/)
  })
})

describe("Mewgenics kit", () => {
  it("renders a pressed icon button with a name", () => {
    const html = renderToStaticMarkup(createElement(MewIconButton, { icon: "search", label: "Sound", selected: true }))
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-label="Sound"')
    expect(html).toContain("mew-icon-button--active")
  })

  it("offers the 32px size", () => {
    const html = renderToStaticMarkup(createElement(MewIconButton, { icon: "search", label: "Sound", selected: true, size: "sm" }))
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain("mew-icon-button--sm")
  })

  it("does not press an unselected icon button", () => {
    const html = renderToStaticMarkup(createElement(MewIconButton, { icon: "search", label: "Sound" }))
    expect(html).not.toContain("aria-pressed")
  })

  it("renders the paper button and tag without sub-caption sizes", () => {
    const html =
      renderToStaticMarkup(createElement(MewButton, { icon: "search" }, "Go")) +
      renderToStaticMarkup(createElement(MewTag, { tone: "good" } as Parameters<typeof MewTag>[0], "Ok"))
    expect(html).toContain("mew-button")
    expect(html).toContain("mew-tag--good")
    expect(html).not.toMatch(/\btext-(?:8|9|xs)\b/)
  })
})
