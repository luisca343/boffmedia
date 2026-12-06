import { describe, expect, it } from "vitest"
import { MH_HUE_SCOPE, MH_INK_TEXT, MH_VARS } from "./mh-helpers"

const ORIGINAL: Record<string, string> = {
  "--mh": "hsl(152 52% 46%)",
  "--mh-bright": "hsl(152 58% 56%)",
  "--mh-soft": "hsl(152 52% 46% / 0.13)",
  "--mh-line": "hsl(152 52% 46% / 0.4)",
  "--rar1": "#969696",
  "--rar2": "#dedede",
  "--rar3": "#a4c43b",
  "--rar4": "#47a33f",
  "--rar5": "#5caebb",
  "--rar6": "#575fd9",
  "--rar7": "#9272e3",
  "--rar8": "#c76d46",
}

describe("MH skin tokens", () => {
  it("keeps the 12 original MH_VARS values byte-equal", () => {
    const vars = MH_VARS as Record<string, unknown>
    for (const [key, value] of Object.entries(ORIGINAL)) expect(vars[key]).toBe(value)
  })

  it("adds --mh-ink for light-theme accent text", () => {
    expect((MH_VARS as Record<string, unknown>)["--mh-ink"]).toBe("hsl(152 52% 28%)")
  })

  it("MH_INK_TEXT switches to the ink only on the light theme", () => {
    expect(MH_INK_TEXT).toContain("text-[var(--mh-bright)]")
    expect(MH_INK_TEXT).toContain("[[data-theme=light]_&]:text-[var(--mh-ink)]")
  })

  it("MH_HUE_SCOPE re-points the accent family and the focus line", () => {
    for (const key of ["--accent", "--accent-bright", "--accent-line", "--accent-soft", "--accent-tint", "--accent-fg", "--focus-line"]) {
      expect(MH_HUE_SCOPE).toContain(`[${key}:var(--mh`)
    }
    expect(MH_HUE_SCOPE.split(" ")[0]).toBe("contents")
  })
})
