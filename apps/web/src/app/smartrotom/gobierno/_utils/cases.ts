import type {
  Apelacion,
  Aviso,
  Buscado,
  Case,
  CaseDep,
  CaseKind,
  Denuncia,
  Expediente,
  Multa,
  Subasta,
} from "../_types"
import { fineStatus, isAppealOpen, withFineStatus } from "./appeal"
import { RESERVED_UUID } from "./personRef"

// Pure view model behind Despacho › Bandeja and Casos. There is no case table: each kind keeps its
// own endpoint and this file flattens the rows into one list. No React, no fetching, no copy.

/** Days a citizen has to pay a fine. Mirrors GOB_RULES.payDays on the server; the due date itself is stored on the fine (`expiresAt`). */
export const PAY_DAYS = 7
/** Rows a list shows before «Cargar más». */
export const CASE_PAGE_SIZE = 25

const DAY_MS = 86_400_000

export const CASE_KINDS: readonly CaseKind[] = [
  "denuncia",
  "multa",
  "apelacion",
  "subasta",
  "buscado",
  "aviso",
  "expediente",
]

export type CaseSources = {
  denuncias?: readonly Denuncia[]
  multas?: readonly Multa[]
  apelaciones?: readonly Apelacion[]
  avisos?: readonly Aviso[]
  subastas?: readonly Subasta[]
  buscados?: readonly Buscado[]
  expedientes?: readonly Expediente[]
}

const DEPS: readonly CaseDep[] = ["seguridad", "justicia", "urbanismo", "hacienda", "poblacion"]

/** The wire carries dates as ISO strings, but the generated types say Date: accept both. */
function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  return typeof value === "string" ? value : ""
}

function time(value: string): number {
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? 0 : ms
}

function depOf(value: string): CaseDep {
  return (DEPS as readonly string[]).includes(value) ? (value as CaseDep) : "justicia"
}

function make(
  kind: CaseKind,
  id: number,
  code: string,
  dep: CaseDep,
  title: string,
  status: string,
  open: boolean,
  who: string | null,
  createdAt: unknown,
  raw: Case["raw"],
): Case {
  return { key: `${kind}:${id}`, id, kind, code, dep, ink: dep, title, status, open, who, createdAt: iso(createdAt), raw }
}

/**
 * What a fine reads: `appealed` while an appeal on it is open (it does not expire meanwhile), else
 * a pending fine past its stored due date reads as `late`. A fine with no `expiresAt` (issued before
 * due dates) is never late. `appealStatus` is the status of the appeal on this fine, when there is one.
 */
export function multaStatus(m: Pick<Multa, "status" | "expiresAt">, now: number, appealStatus?: string | null): string {
  const status = fineStatus(m.status, appealStatus)
  const due = m.expiresAt ? time(iso(m.expiresAt)) : 0
  if (status === "pending" && due > 0 && now > due) return "late"
  return status
}

export function toDenunciaCase(d: Denuncia): Case {
  const open = d.status === "pending" || d.status === "reviewing"
  return make("denuncia", d.id, d.code, "seguridad", d.description, d.status, open, d.accused?.username ?? null, d.createdAt, d)
}

export function toMultaCase(m: Multa, now: number, appealStatus?: string | null): Case {
  const status = multaStatus(m, now, appealStatus)
  const open = status === "pending" || status === "late" || status === "appealed"
  // The raw fine carries the derived status too, so the detail and the actions read what the row reads.
  return make("multa", m.id, m.code, "hacienda", m.reason, status, open, m.player.username, m.createdAt, withFineStatus(m, appealStatus))
}

export function toApelacionCase(a: Apelacion): Case {
  const open = a.status === "pending" || a.status === "reviewing"
  return make("apelacion", a.id, a.code, "justicia", a.grounds, a.status, open, a.player.username, a.createdAt, a)
}

export function toSubastaCase(s: Subasta): Case {
  return make("subasta", s.id, s.code, "urbanismo", `${s.town} ${s.number}`, s.status, s.status === "live", s.bidder?.username ?? null, s.createdAt, s)
}

export function toBuscadoCase(b: Buscado): Case {
  return make("buscado", b.id, b.code, "seguridad", b.offense, b.status, b.status === "active", b.player.username, b.createdAt, b)
}

/** A sighting waits for an officer while it is pending; its title is the place the citizen reports. */
export function toAvisoCase(v: Aviso): Case {
  const who = v.reporter.uuid === RESERVED_UUID ? null : v.reporter.username
  return make("aviso", v.id, v.code, "seguridad", v.place, v.status, v.status === "pending", who, v.createdAt, v)
}

export function toExpedienteCase(e: Expediente): Case {
  return make("expediente", e.id, e.code, depOf(e.dep), e.title, e.status, e.status === "open", e.subject.username, e.createdAt, e)
}

/** Every record of every kind as one list, newest first. */
export function toCases(src: CaseSources, now: number = Date.now()): Case[] {
  const appealOf = new Map((src.apelaciones ?? []).filter((a) => isAppealOpen(a.status)).map((a) => [a.multaId, a.status]))
  const all: Case[] = [
    ...(src.denuncias ?? []).map(toDenunciaCase),
    ...(src.multas ?? []).map((m) => toMultaCase(m, now, appealOf.get(m.id))),
    ...(src.apelaciones ?? []).map(toApelacionCase),
    ...(src.subastas ?? []).map(toSubastaCase),
    ...(src.buscados ?? []).map(toBuscadoCase),
    ...(src.avisos ?? []).map(toAvisoCase),
    ...(src.expedientes ?? []).map(toExpedienteCase),
  ]
  // Offset pages can overlap when a record is created between two fetches: keep one row per case.
  const unique = [...new Map(all.map((c) => [`${c.kind}:${c.id}`, c])).values()]
  return unique.sort((a, b) => time(b.createdAt) - time(a.createdAt))
}

/**
 * What waits for an officer's decision today: open reports and appeals, fines past their payment
 * window, auctions that close within a day (or are overdue to close), and sightings still
 * pending. Wanted orders and expedientes are tracked work, not decisions, and never land here.
 */
export function inBandeja(c: Case, now: number = Date.now()): boolean {
  switch (c.kind) {
    case "multa":
      return c.status === "late"
    case "subasta": {
      if (c.status !== "live") return false
      return time(iso((c.raw as Subasta).endsAt)) - now < DAY_MS
    }
    case "expediente":
    case "buscado":
      return false
    default:
      return c.open
  }
}

/** The Bandeja list: what inBandeja keeps, oldest first because the longest wait comes first. */
export function bandeja(cases: readonly Case[], now: number = Date.now()): Case[] {
  return cases.filter((c) => inBandeja(c, now)).sort((a, b) => time(a.createdAt) - time(b.createdAt))
}

export type CaseState = "abiertos" | "cerrados" | "todos"

export type CaseFilter = {
  /** Free text over code, title and person. */
  q?: string
  kind?: CaseKind | "todo"
  state?: CaseState
  dep?: CaseDep | "todo"
}

function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()
}

function matches(c: Case, f: CaseFilter, ignoreKind: boolean): boolean {
  if (!ignoreKind && f.kind && f.kind !== "todo" && c.kind !== f.kind) return false
  if (f.dep && f.dep !== "todo" && c.dep !== f.dep) return false
  if (f.state === "abiertos" && !c.open) return false
  if (f.state === "cerrados" && c.open) return false
  const q = fold(f.q ?? "")
  if (q && !fold(`${c.code} ${c.title} ${c.who ?? ""}`).includes(q)) return false
  return true
}

export function filterCases(cases: readonly Case[], f: CaseFilter): Case[] {
  return cases.filter((c) => matches(c, f, false))
}

/** Counts for the kind chips: every other filter applies, the kind itself does not. */
export function kindCounts(cases: readonly Case[], f: CaseFilter): Record<CaseKind | "todo", number> {
  const counts = { todo: 0 } as Record<CaseKind | "todo", number>
  for (const k of CASE_KINDS) counts[k] = 0
  for (const c of cases) {
    if (!matches(c, f, true)) continue
    counts.todo += 1
    counts[c.kind] += 1
  }
  return counts
}

/** Counts for the department chips of the Bandeja. */
export function depCounts(cases: readonly Case[]): Record<CaseDep | "todo", number> {
  const counts = { todo: cases.length } as Record<CaseDep | "todo", number>
  for (const d of DEPS) counts[d] = 0
  for (const c of cases) counts[c.dep] += 1
  return counts
}

export type CasePage = { rows: Case[]; hasMore: boolean; remaining: number }

/** First `pages` pages of `size` rows; «Cargar más» raises `pages` by one. */
export function sliceCases(rows: readonly Case[], pages: number, size: number = CASE_PAGE_SIZE): CasePage {
  const end = Math.max(1, pages) * size
  return { rows: rows.slice(0, end), hasMore: rows.length > end, remaining: Math.max(0, rows.length - end) }
}

/** The person a case is about: the accused, the fined, the appellant, the wanted, the leader, the subject. */
export function personOf(c: Case): string | null {
  switch (c.kind) {
    case "denuncia":
      return (c.raw as Denuncia).accused?.uuid ?? null
    case "multa":
      return (c.raw as Multa).player.uuid
    case "apelacion":
      return (c.raw as Apelacion).player.uuid
    case "subasta":
      return (c.raw as Subasta).bidder?.uuid ?? null
    case "buscado":
      return (c.raw as Buscado).player.uuid
    case "expediente":
      return (c.raw as Expediente).subject.uuid
    default:
      return null
  }
}

/** Every case about one person, newest first (the list is already sorted), minus the one being read. */
export function casesOfPerson(cases: readonly Case[], uuid: string | null | undefined, exceptKey?: string): Case[] {
  if (!uuid) return []
  return cases.filter((c) => c.key !== exceptKey && personOf(c) === uuid)
}
