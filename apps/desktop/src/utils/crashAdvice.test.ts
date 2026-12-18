import { describe, expect, it } from "vitest"

import { messages } from "../i18n/messages"
import { mentionsRepair } from "./crashAdvice"

type Crash = Record<string, unknown>

function actions(locale: "es" | "en"): string[] {
  const crash = (messages[locale] as unknown as { crash: Crash }).crash
  return Object.values(crash)
    .filter((v): v is { action: string } => typeof v === "object" && v !== null && "action" in v)
    .map((v) => v.action)
}

describe("mentionsRepair", () => {
  it.each(["Repara la instalación desde la ficha del pack.", "Reparar la instalación.", "Repair the install and restart."])(
    "is true for %s",
    (text) => {
      expect(mentionsRepair(text)).toBe(true)
    },
  )

  it("is false for the out-of-memory and wrong-java advice in both locales", () => {
    for (const locale of ["es", "en"] as const) {
      const crash = (messages[locale] as unknown as { crash: Record<string, { action: string }> }).crash
      for (const id of ["outofmemoryerror", "java-heap-space"]) {
        expect(crash[id], `${locale} ${id}`).toBeDefined()
        expect(mentionsRepair(crash[id].action)).toBe(false)
      }
    }
  })

  it("is true for every es crash action that says Repara", () => {
    const withRepara = actions("es").filter((a) => /Repara/.test(a))
    expect(withRepara.length).toBeGreaterThan(0)
    for (const action of withRepara) expect(mentionsRepair(action)).toBe(true)
  })

  it("is true for every en crash action that says Repair", () => {
    for (const action of actions("en").filter((a) => /Repair/.test(a))) expect(mentionsRepair(action)).toBe(true)
  })
})
