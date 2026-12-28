import { useFormatter, useTranslations } from "next-intl"
import type { AuditChange } from "@/app/smartrotom/gobierno/_types/viaria"

/**
 * The changes of an entry in words. The registers write codes; the few a reader needs are translated here, and what
 * only serves the machine (keys of segments, numbers of records) is left out.
 */
const FIELDS = ["state", "priority", "cutConfirmed", "cut", "name", "code", "category", "ownership", "owner", "requestedSpeed", "speed", "title", "action", "description", "reason", "positionPercent", "direction", "type", "closesRoad", "closureDirection", "plannedStart", "plannedEnd", "anomaly"] as const
type Field = (typeof FIELDS)[number]
const VALUES = [
  "operational", "damaged", "missing", "removed", "pending", "review", "resolved", "scheduled", "active", "paused", "finished", "cancelled",
  "urgent", "high", "normal", "true", "false", "both", "ab", "ba", "gobierno", "teras", "municipio", "concesion", "referencia", "autopista", "nacional", "comarcal", "rural", "urbana",
  "gantry", "speedLimit", "yield", "guardrail", "lighting", "crossing", "signal", "directionSign", "bridge", "tunnel", "pavement", "beacon", "danado", "ausente",
] as const
type Value = (typeof VALUES)[number]
/** What people write is shown as they wrote it, even when it reads like a code. */
const WRITTEN: readonly Field[] = ["name", "code", "title", "action", "description", "reason", "requestedSpeed", "speed", "positionPercent"]

export function useChangeText() {
  const tf = useTranslations("boletin.viaria.historial.field")
  const tv = useTranslations("boletin.viaria.historial.value")
  const format = useFormatter()
  const isField = (f: string): f is Field => (FIELDS as readonly string[]).includes(f)
  const isValue = (v: string): v is Value => (VALUES as readonly string[]).includes(v)
  const text = (field: Field, value: string | null) => {
    if (value === null || value === "") return null
    if (field === "plannedStart" || field === "plannedEnd") {
      const day = new Date(value)
      return Number.isNaN(day.getTime()) ? value : format.dateTime(day, { day: "numeric", month: "short", timeZone: "UTC" })
    }
    return !WRITTEN.includes(field) && isValue(value) ? tv(value) : value
  }
  /** A lone change of state needs no name: the entry already says what it is about. */
  const bare = (changes: readonly AuditChange[]) => changes.length === 1 && changes[0].field === "state"
  return (changes: readonly AuditChange[]): AuditChange[] =>
    changes.flatMap((c) => (isField(c.field) ? [{ field: bare(changes) ? "" : tf(c.field), before: text(c.field, c.before), after: text(c.field, c.after) }] : []))
}
