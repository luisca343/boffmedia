import type { Tone } from "../boletin"
import type { TramiteApelacion, TramiteDenuncia, TramiteMulta } from "../../_types"
import type { TramiteItem } from "../../_hooks/useTramites"

// What the citizen's Mis trámites needs to say about a record, as data: which status word and tone,
// which department ink, and when a fine is due. No React, no copy: the screens turn keys into text.

/** Department inks, the same hexes the kit uses for its code colours. */
export const INK = { hacienda: "#1D6B47", seguridad: "#2B5599", justicia: "#862F4E" } as const

export type TramiteKind = TramiteItem["kind"]
export type TramiteGroup = "multas" | "denuncias" | "avisos"

/**
 * A fine's payment deadline, as the server stored it (issue + 7 days). Fines issued before due
 * dates existed have none: they show no deadline and are never late.
 */
export function dueAt(m: Pick<TramiteMulta, "expiresAt">): Date | null {
  if (!m.expiresAt) return null
  const ms = Date.parse(m.expiresAt)
  return Number.isNaN(ms) ? null : new Date(ms)
}

/** Whether an unpaid, un-appealed fine is past its deadline. No deadline, never late. */
export function isLate(m: Pick<TramiteMulta, "status" | "expiresAt">, now: number = Date.now()): boolean {
  const due = dueAt(m)
  return m.status === "pending" && due !== null && now > due.getTime()
}

/** A fine the citizen can pay: pending. Under appeal (`appealed`, derived by `withFineStatus`) it waits for the decision. */
export function canPay(m: Pick<TramiteMulta, "status">): boolean {
  return m.status === "pending"
}

const TONE: Record<string, Tone> = {
  pending: "pend",
  reviewing: "live",
  resolved: "ok",
  dismissed: "neu",
  late: "bad",
  paid: "ok",
  cancelled: "neu",
  appealed: "live",
  upheld: "neu",
  overturned: "ok",
  confirmed: "ok",
  discarded: "neu",
}

export type TramiteLook = {
  /** Key under `boletin.status`. */
  statusKey: string
  tone: Tone
  ink: string
  group: TramiteGroup
}

/** The word, tone, ink and filter group of one record. A fine waiting for payment reads «Por pagar». */
export function lookOf(item: TramiteItem, now: number = Date.now()): TramiteLook {
  if (item.kind === "multa") {
    const late = isLate(item.raw, now)
    const status = late ? "late" : item.raw.status
    return {
      statusKey: item.toAct ? "toPay" : status,
      tone: TONE[status] ?? "neu",
      ink: INK.hacienda,
      group: "multas",
    }
  }
  if (item.kind === "apelacion") {
    return { statusKey: item.raw.status, tone: TONE[item.raw.status] ?? "neu", ink: INK.justicia, group: "multas" }
  }
  if (item.kind === "aviso") {
    return { statusKey: item.raw.status, tone: TONE[item.raw.status] ?? "neu", ink: INK.seguridad, group: "avisos" }
  }
  return { statusKey: item.raw.status, tone: TONE[item.raw.status] ?? "neu", ink: INK.seguridad, group: "denuncias" }
}

export type TramiteFilter = "todo" | "hacer" | "multas" | "denuncias" | "avisos"

export function matchesFilter(item: TramiteItem, filter: TramiteFilter, now: number = Date.now()): boolean {
  if (filter === "todo") return true
  if (filter === "hacer") return item.toAct
  return lookOf(item, now).group === filter
}

/** The fine an appeal is about, when it is in the same list. */
export function multaOfApelacion(items: readonly TramiteItem[], a: Pick<TramiteApelacion, "multaId">): TramiteMulta | null {
  const found = items.find((i) => i.kind === "multa" && i.raw.id === a.multaId)
  return found && found.kind === "multa" ? found.raw : null
}

/** The appeal opened on a fine, when it is in the same list. */
export function apelacionOfMulta(items: readonly TramiteItem[], m: Pick<TramiteMulta, "id" | "appealId">): TramiteApelacion | null {
  const found = items.find((i) => i.kind === "apelacion" && (i.raw.id === m.appealId || i.raw.multaId === m.id))
  return found && found.kind === "apelacion" ? found.raw : null
}

/** One-line headline of a report: the first line of what the citizen wrote, trimmed. */
export function headline(d: Pick<TramiteDenuncia, "description">, max = 90): string {
  const line = d.description.trim().split(/\r?\n/)[0] ?? ""
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line
}
