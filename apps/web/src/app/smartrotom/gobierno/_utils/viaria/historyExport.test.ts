import { describe, expect, it } from "vitest"
import { buildHistoryExport, sanitizeEntries, sanitizeText } from "./historyExport"
import type { AuditEntry } from "../../_types/viaria"

const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  version: 5,
  at: "2026-12-18T09:00:00Z",
  actor: "Luis Pérez",
  action: "work.active",
  targetId: "w-1",
  reason: "Obra de firme",
  changes: [{ field: "state", before: "scheduled", after: "active" }],
  ...over,
})

describe("saneado de textos", () => {
  it("redacta secretos y coordenadas, y deja el texto normal", () => {
    expect(sanitizeText("api_key=abc123")).toBe("[redactado]")
    expect(sanitizeText("Bearer xyz")).toBe("[redactado]")
    expect(sanitizeText("posición x: 120 z: -40")).toBe("[coordenadas]")
    expect(sanitizeText("(120, -40)")).toBe("[coordenadas]")
    expect(sanitizeText("  Renovación del firme  ")).toBe("Renovación del firme")
    expect(sanitizeText(null)).toBeNull()
  })

  it("acorta los textos largos", () => {
    const long = "a".repeat(300)
    expect(sanitizeText(long)?.length).toBe(201)
  })
})

describe("exportación del historial", () => {
  it("numera a los responsables en orden de aparición y no expone el nombre", () => {
    const rows = sanitizeEntries([entry({ version: 5, actor: "Luis Pérez" }), entry({ version: 6, actor: "Ana Ruiz" }), entry({ version: 7, actor: "Luis Pérez" })])
    expect(rows.map((r) => r.actor)).toEqual(["operador-1", "operador-2", "operador-1"])
    const json = buildHistoryExport([entry()], { scope: "Muestra", networkVersion: 7 })
    expect(json).not.toContain("Luis")
  })

  it("no incluye campos que el ámbito no permite exportar", () => {
    const json = JSON.parse(buildHistoryExport([entry()], { scope: "Muestra", networkVersion: 7 })) as { entries: Record<string, unknown>[] }
    expect(Object.keys(json.entries[0]).sort()).toEqual(["action", "actor", "at", "changes", "reason", "targetId", "version"])
  })

  it("el documento lleva formato, versión y el ámbito de la vista", () => {
    const doc = JSON.parse(buildHistoryExport([], { scope: "Red viaria", networkVersion: 17 })) as Record<string, unknown>
    expect(doc).toMatchObject({ format: "gobierno-viaria-historial", formatVersion: 1, scope: "Red viaria", networkVersion: 17, entries: [] })
  })
})
