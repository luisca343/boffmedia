import type { AuditEntry } from "../../_types/viaria"

/**
 * Export of the history for review outside the app. Pure: the caller decides where the text goes.
 * Nothing here reads a secret, a key or a personal identifier, and nothing is ever imported back.
 */

const SECRET = /(token|secret|password|contrase|api[_-]?key|clave|bearer|cookie|session)/i
/** Coordinates in any spelling: x: 12, z=-4, (12, -4). Private positions never leave the app. */
const COORD = /\b[xz]\s*[:=]\s*-?\d|\(\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*\)/i
const MAX_TEXT = 200

export function sanitizeText(value: string | null): string | null {
  if (value === null) return null
  if (SECRET.test(value)) return "[redactado]"
  if (COORD.test(value)) return "[coordenadas]"
  const trimmed = value.trim()
  return trimmed.length > MAX_TEXT ? `${trimmed.slice(0, MAX_TEXT)}…` : trimmed
}

export interface ExportedEntry {
  version: number
  at: string
  action: string
  targetId: string
  reason: string
  /** A stable label for the person who acted, numbered in order of first appearance in this export. */
  actor: string
  changes: { field: string; before: string | null; after: string | null }[]
}

/**
 * The entries of a filtered list, sanitized. The actor is replaced by a number that is stable within one
 * export, so the sequence of who did what stays readable without naming anyone.
 */
export function sanitizeEntries(entries: readonly AuditEntry[]): ExportedEntry[] {
  const labels = new Map<string, string>()
  const labelOf = (actor: string) => {
    let label = labels.get(actor)
    if (!label) {
      label = `operador-${labels.size + 1}`
      labels.set(actor, label)
    }
    return label
  }
  return entries.map((e) => ({
    version: e.version,
    at: sanitizeText(e.at) ?? "",
    action: sanitizeText(e.action) ?? "",
    targetId: sanitizeText(e.targetId) ?? "",
    reason: sanitizeText(e.reason) ?? "",
    actor: labelOf(e.actor),
    changes: e.changes.map((c) => ({ field: sanitizeText(c.field) ?? "", before: sanitizeText(c.before), after: sanitizeText(c.after) })),
  }))
}

export interface HistoryExport {
  format: "gobierno-viaria-historial"
  formatVersion: 1
  scope: string
  networkVersion: number
  entries: ExportedEntry[]
}

/** The JSON document for the entries the reviewer sees. Two-space indent so a diff reads line by line. */
export function buildHistoryExport(entries: readonly AuditEntry[], options: { scope: string; networkVersion: number }): string {
  const doc: HistoryExport = { format: "gobierno-viaria-historial", formatVersion: 1, scope: options.scope, networkVersion: options.networkVersion, entries: sanitizeEntries(entries) }
  return JSON.stringify(doc, null, 2)
}
