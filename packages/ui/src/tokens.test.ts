import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const css = readFileSync(fileURLToPath(new URL("../../tailwind-config/base.css", import.meta.url)), "utf8")

/** Body of the first rule whose selector list matches `selector` exactly. */
function block(selector: string): string {
  const start = css.indexOf(selector + " {")
  if (start < 0) throw new Error(`no block ${selector}`)
  const open = css.indexOf("{", start)
  const close = css.indexOf("\n}", open)
  return css.slice(open + 1, close)
}

const THEMES = {
  dark: block(':root,\n[data-theme="dark"]'),
  light: block('[data-theme="light"]'),
} as const

function token(theme: keyof typeof THEMES, name: string): string {
  const m = THEMES[theme].match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\b`))
  if (!m) throw new Error(`token ${name} not found in ${theme}`)
  return m[1].toLowerCase()
}

function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = ch.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe("dim text token", () => {
  const ratios: string[] = []
  for (const theme of ["dark", "light"] as const) {
    for (const surface of ["bg", "panel"]) {
      it(`--dim on --${surface} is at least 4.5:1 (${theme})`, () => {
        const ratio = contrast(token(theme, "--dim"), token(theme, `--${surface}`))
        ratios.push(`dim ${theme} on ${surface}: ${ratio.toFixed(2)}`)
        expect(ratio).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
  it("logs the ratios", () => {
    console.log(ratios.join("\n"))
  })
})

describe("decoration dim", () => {
  it("--line-dim keeps the old --dim values", () => {
    expect(token("dark", "--line-dim")).toBe("#5f6774")
    expect(token("light", "--line-dim")).toBe("#8b93a1")
  })
})

describe("tone fg on tint", () => {
  for (const theme of ["dark", "light"] as const) {
    for (const tone of ["accent", "ok", "warn", "info", "bad", "neutral"]) {
      it(`--${tone}-fg on --${tone}-tint is at least 4.5:1 (${theme})`, () => {
        const ratio = contrast(token(theme, `--${tone}-fg`), token(theme, `--${tone}-tint`))
        expect(ratio).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})

describe("cut ladder", () => {
  it("rungs are 4 / 8 / 12 / 16 px", () => {
    const root = block(":root")
    const px = [4, 8, 12, 16].map((n) => {
      const m = root.match(new RegExp(`--cut-${n}:\\s*([\\d.]+)rem`))
      if (!m) throw new Error(`--cut-${n} missing`)
      return parseFloat(m[1]) * 16
    })
    expect(px).toEqual([4, 8, 12, 16])
  })
})
