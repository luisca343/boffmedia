import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { MewButton, MewChip, MewIconButton, MewTag } from "../../../../../../../packages/tools/mewgenics/src/mew-kit"

// Node-only: the skin is a stylesheet plus small components, so the guards read
// the CSS as text and render the components to static markup.
const SRC = resolve(__dirname, "../../../../../../../packages/tools/mewgenics/src")
const CSS = readFileSync(join(SRC, "mew-skin.css"), "utf8")
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const f = join(dir, n)
    return statSync(f).isDirectory() ? sources(f) : /\.tsx?$/.test(n) ? [readFileSync(f, "utf8")] : []
  })
const CODE = sources(SRC).join("\n")

/** Tokens declared in the first block that opens with `selector`. */
function tokens(selector: string): Record<string, string> {
  const at = CSS.indexOf(selector)
  const body = CSS.slice(CSS.indexOf("{", at) + 1, CSS.indexOf("\n}", at))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]))
}
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe("mew-skin.css", () => {
  const dark = tokens(".mew-skin {")
  const light = { ...dark, ...tokens('[data-theme="light"] .mew-skin') }

  // The approved «papel y tinta» board. Change these only with the design.
  it("keeps the board's palette", () => {
    expect(dark).toMatchObject({
      "--mwp-ink": "#14110f", "--mwp-paper-hi": "#f6f0e1", "--mwp-paper": "#e9dfc9", "--mwp-paper-2": "#dbcfb4",
      "--mwp-kraft": "#bfa67a", "--mwp-mustard": "#e2c56b", "--mwp-mana": "#4f74b8", "--mwp-night": "#17161a",
    })
    expect(light["--mwp-night"]).toBe("#cdbf9f")
  })

  it("keeps text readable on the ground, in both themes, and on paper", () => {
    for (const theme of [dark, light]) {
      expect(contrast(theme["--mwp-cream"], theme["--mwp-night"])).toBeGreaterThan(4.5)
      expect(contrast(theme["--mwp-cream-dim"], theme["--mwp-night"])).toBeGreaterThan(4.5)
      expect(contrast(theme["--mwp-pink"], theme["--mwp-night"])).toBeGreaterThan(4.5)
    }
    for (const paper of ["--mwp-paper", "--mwp-paper-hi", "--mwp-paper-2"]) {
      expect(contrast(dark["--mwp-ink-soft"], dark[paper]), paper).toBeGreaterThan(4.5)
    }
    expect(contrast(dark["--mwp-good-ink"], dark["--mwp-paper-good"])).toBeGreaterThan(4.5)
    expect(contrast(dark["--mwp-warn-ink"], dark["--mwp-paper-warn"])).toBeGreaterThan(4.5)
    expect(contrast(dark["--mwp-bad-ink"], dark["--mwp-paper-bad"])).toBeGreaterThan(4.5)
  })

  it("defines every token the package reads", () => {
    const defined = new Set([...(CSS + CODE).matchAll(/(--mw[pf]-[\w-]+)"?\s*:/g)].map((m) => m[1]))
    const read = new Set([...(CSS + CODE).matchAll(/var\((--mw[pf]-[\w-]+)/g)].map((m) => m[1]))
    expect([...read].filter((t) => !defined.has(t))).toEqual([])
  })

  it("styles every mp-* class the components use", () => {
    const styled = new Set([...CSS.matchAll(/\.(mp-[\w-]+)/g)].map((m) => m[1]))
    // `mp-fc${i}` and friends are built from a prefix that ends in a dash or a stem.
    const used = new Set([...CODE.matchAll(/(?<![\w-])(mp-[\w-]*\w)(?![\w-]|\$)/g)].map((m) => m[1]))
    expect([...used].filter((c) => !styled.has(c))).toEqual([])
  })

  it("uses one transition duration and respects reduced motion", () => {
    const durations = [...CSS.matchAll(/transition:[^;]*;/g)].flatMap((m) => [...m[0].matchAll(/(\d+)ms/g)].map((d) => d[1]))
    expect(new Set(durations)).toEqual(new Set(["140"]))
    expect(CSS).toContain("prefers-reduced-motion: reduce")
  })
})

describe("Mewgenics kit", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)

  it("names an icon button and says when it is pressed", () => {
    const on = html(createElement(MewIconButton, { icon: "heart", label: "Favorito", selected: true }))
    expect(on).toContain('aria-pressed="true"')
    expect(on).toContain('aria-label="Favorito"')
    expect(html(createElement(MewIconButton, { icon: "heart", label: "Favorito" }))).not.toContain("aria-pressed")
  })

  it("tells a filter's state to assistive tech", () => {
    expect(html(createElement(MewChip, { on: true } as Parameters<typeof MewChip>[0], "Raro"))).toContain('aria-pressed="true"')
    expect(html(createElement(MewChip, { on: false } as Parameters<typeof MewChip>[0], "Raro"))).toContain('aria-pressed="false"')
  })

  it("renders button variants and tag tones", () => {
    expect(html(createElement(MewButton, { icon: "link" }, "Go"))).toContain("mp-btn mp-q")
    expect(html(createElement(MewTag, { tone: "good" } as Parameters<typeof MewTag>[0], "Ok"))).toContain("mp-tone-good")
  })
})
