import { beforeEach, describe, expect, it } from "vitest"

import { setLocale, translate } from "./index"
import { messages } from "./messages"

/** Copy for the update-status cycle. Reads the catalogue directly: translate() falls back to es. */
function content(locale: "es" | "en"): Record<string, string> {
  return (messages[locale] as Record<string, Record<string, string>>).content
}

const KEYS = [
  "chipUpToDate", "chipUpdate", "chipUnchecked", "chipUncheckedHint", "chipNoBaseline",
  "chipCheckFailed", "chipPinned", "chipUnidentified", "chipAdded", "scanAdded", "scanNever", "scanUpdates",
  "scanChecked", "scanUnchecked", "scanManual", "scanLocked", "scanUnknown",
  "scanNoBaseline", "scanFailed", "chipError", "errFileInUse", "errCheckFailed",
  "chipManualHint", "errCfSession", "errCfUnavailable", "errCfRestricted", "errCfInvalid",
]
const SAME_IN_BOTH: string[] = ["chipError", "Error"]
const COUNTED = KEYS.filter(k => k.startsWith("scan"))

describe("update status copy", () => {
  beforeEach(() => setLocale("es"))

  it.each(KEYS)("%s exists in es and en and en is not the es text", (key) => {
    const es = content("es")[key]
    const en = content("en")[key]
    expect(typeof es).toBe("string")
    expect(typeof en).toBe("string")
    expect(es.length).toBeGreaterThan(0)
    expect(en.length).toBeGreaterThan(0)
    if (!SAME_IN_BOTH.includes(key)) expect(en).not.toBe(es)
  })

  it.each(["es", "en"] as const)("count placeholders render in %s", (locale) => {
    setLocale(locale)
    for (const key of COUNTED) {
      const text = translate("content", key, { count: 7 })
      expect(text).toContain("7")
      expect(text).not.toContain("{count}")
    }
  })

  it("scanReport is gone in both locales", () => {
    expect(content("es").scanReport).toBeUndefined()
    expect(content("en").scanReport).toBeUndefined()
  })
})
