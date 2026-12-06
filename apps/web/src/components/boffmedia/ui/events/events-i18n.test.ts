import { createTranslator } from "next-intl"
import { describe, expect, it } from "vitest"
import enEvents from "../../../../../locales/en/events.json"
import esEvents from "../../../../../locales/es/events.json"

// `events.detail.playerLineMeta` is an ICU plural with two arguments. check-i18n verifies that a key
// exists in both locales, not its arguments: a mismatch would throw at render.
describe("events.detail.playerLineMeta", () => {
  const es = createTranslator({ locale: "es", messages: esEvents, namespace: "events.detail" })
  const en = createTranslator({ locale: "en", messages: enEvents, namespace: "events.detail" })

  it("renders the Spanish plural", () => {
    expect(es("playerLineMeta", { medals: 1, achievements: 3 })).toBe("1 medalla · 3 logros")
    expect(es("playerLineMeta", { medals: 0, achievements: 1 })).toBe("0 medallas · 1 logro")
  })
  it("renders the English plural", () => {
    expect(en("playerLineMeta", { medals: 1, achievements: 3 })).toBe("1 medal · 3 achievements")
    expect(en("playerLineMeta", { medals: 2, achievements: 1 })).toBe("2 medals · 1 achievement")
  })
})
