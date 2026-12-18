import { beforeEach, describe, expect, it } from "vitest"

import { setLocale, translate } from "./index"
import { messages } from "./messages"

/**
 * Copy for the data-loss fixes (uninstall, Files delete, repair).
 *
 * `translate` falls back to es when an en key is missing, so a translate-only
 * check would pass with a hole in en. These read the catalogue directly, then
 * go through the real translator for the placeholders.
 */
function ns(locale: "es" | "en", name: string): Record<string, string> {
  const root = messages[locale] as Record<string, Record<string, string>>
  return root[name]
}

const SL1_KEYS = [
  "uninstallTitle",
  "uninstallWarning",
  "uninstallDetail",
  "uninstallWarningEmulator",
  "uninstallDetailEmulator",
]

describe("data-loss copy · uninstall", () => {
  beforeEach(() => setLocale("es"))

  it.each(SL1_KEYS)("%s exists in es and en and en is not the es text", (key) => {
    const es = ns("es", "packs")[key]
    const en = ns("en", "packs")[key]
    expect(typeof es).toBe("string")
    expect(typeof en).toBe("string")
    expect(es.length).toBeGreaterThan(0)
    expect(en.length).toBeGreaterThan(0)
    expect(en).not.toBe(es)
  })

  it.each(["es", "en"] as const)("uninstallTitle names the pack in %s", (locale) => {
    setLocale(locale)
    expect(translate("packs", "uninstallTitle", { name: "Mi Pack" })).toContain("Mi Pack")
  })

  it("uninstallDetail says the worlds stay, in both languages", () => {
    expect(ns("es", "packs").uninstallDetail).toContain("mundos")
    expect(ns("en", "packs").uninstallDetail).toContain("worlds")
  })

  it("the Minecraft warning admits user-added mods go too", () => {
    expect(ns("es", "packs").uninstallWarning).toContain("también los que añadiste tú")
    expect(ns("en", "packs").uninstallWarning).toContain("including any you added")
  })
})

const FILES_KEYS = [
  "deleteConfirmTitle",
  "deleteConfirmFile",
  "deleteConfirmFolder",
  "deleteConfirmFolderNoSize",
  "deleteSizing",
  "deleteCancel",
  "deleteConfirmButton",
]

describe("data-loss copy · Files delete", () => {
  beforeEach(() => setLocale("es"))

  it.each(FILES_KEYS)("%s exists in es and en and en is not the es text", (key) => {
    const es = ns("es", "files")[key]
    const en = ns("en", "files")[key]
    expect(typeof es).toBe("string")
    expect(typeof en).toBe("string")
    expect(es.length).toBeGreaterThan(0)
    expect(en.length).toBeGreaterThan(0)
    expect(en).not.toBe(es)
  })

  it.each(["es", "en"] as const)("name and size placeholders resolve in %s", (locale) => {
    setLocale(locale)
    expect(translate("files", "deleteConfirmTitle", { name: "saves" })).toContain("saves")
    for (const key of ["deleteConfirmFile", "deleteConfirmFolder"]) {
      const text = translate("files", key, { size: "48 MB" })
      expect(text).toContain("48 MB")
      expect(text).not.toContain("{size}")
    }
  })
})

const REPAIR_PACKS_KEYS = [
  "repairTitle",
  "repairWarning",
  "repairBackup",
  "repairKeeps",
  "repairConfirmButton",
  "repairBackupFailed",
]

describe("data-loss copy · Repair", () => {
  beforeEach(() => setLocale("es"))

  it.each(REPAIR_PACKS_KEYS)("packs.%s exists in es and en and en is not the es text", (key) => {
    const es = ns("es", "packs")[key]
    const en = ns("en", "packs")[key]
    expect(typeof es).toBe("string")
    expect(typeof en).toBe("string")
    expect(es.length).toBeGreaterThan(0)
    expect(en.length).toBeGreaterThan(0)
    expect(en).not.toBe(es)
  })

  it.each([
    ["crash", "repairBackupNote"],
    ["backups", "preRepairBadge"],
    ["packDetail", "damageExplanation"],
  ])("%s.%s exists in es and en and en is not the es text", (namespace, key) => {
    const es = ns("es", namespace)[key]
    const en = ns("en", namespace)[key]
    expect(typeof es).toBe("string")
    expect(typeof en).toBe("string")
    expect(en).not.toBe(es)
  })

  it("the copy says a backup copy is saved first", () => {
    expect(ns("es", "packs").repairBackup).toContain("copia")
    expect(ns("es", "packDetail").damageExplanation).toContain("copia")
    expect(ns("es", "crash").repairBackupNote).toContain("copia")
    expect(ns("en", "packs").repairBackup).toMatch(/copy|backup/i)
    expect(ns("en", "packDetail").damageExplanation).toMatch(/copy|backup/i)
    expect(ns("en", "crash").repairBackupNote).toMatch(/copy|backup/i)
  })

  it.each(["es", "en"] as const)("repairTitle keeps the pack name in %s", (locale) => {
    setLocale(locale)
    const text = translate("packs", "repairTitle", { name: "Boff SMP" })
    expect(text).toContain("Boff SMP")
    expect(text).not.toContain("{name}")
  })
})
