import type {
  ViariaAccionIncidenciaApi,
  ViariaAccionObraApi,
  ViariaAnomaliaApi,
  ViariaActivo,
  ViariaAuditoriaRow,
  ViariaEstadoActivoApi,
  ViariaEstadoIncidenciaApi,
  ViariaEstadoObraApi,
  ViariaIncidencia,
  ViariaIncidenciaWrite,
  ViariaObra,
  ViariaObraWrite,
  ViariaPrioridadApi,
  ViariaSentidoCierreApi,
  ViariaTitularidadApi,
  ViariaVia,
  ViariaViaWrite,
} from "@/services/api/smartrotom/gobiernoService"
import type { Cartel } from "../../_types"
import type {
  Asset,
  AssetState,
  AuditChange,
  AuditEntry,
  Cause,
  Direction,
  Issue,
  IssuePriority,
  IssueState,
  Network,
  Road,
  RoadOwner,
  Sign,
  Work,
  WorkState,
} from "../../_types/viaria"
import type { RoadMap } from "./roadAdapter"
import type { RoadDraft } from "./roads"
import { normalizeRoadCode } from "./roads"
import type { IssueDraft } from "./issues"
import type { WorkDraft } from "./works"
import { parseCauseSource } from "./closure"
import { signDirectionOf } from "./signs"

/**
 * The red viaria API ⇄ the Gobierno domain. Pure: no I/O, no React. The API speaks Spanish ASCII enums and numeric ids;
 * the domain speaks English and strings. Every translation happens here, in one place, and nowhere in the views.
 */

// ── Enums ────────────────────────────────────────────────────────────────────

const OWNER_OF_API: Record<ViariaTitularidadApi, RoadOwner> = { gobierno: "teras", municipio: "municipio", concesion: "concesion" }
const OWNER_TO_API: Record<RoadOwner, ViariaTitularidadApi> = { teras: "gobierno", municipio: "municipio", concesion: "concesion" }

const ASSET_STATE_OF_API: Record<ViariaEstadoActivoApi, AssetState> = { operativo: "operational", danado: "damaged", ausente: "missing", retirado: "removed" }
const ASSET_STATE_TO_API: Record<AssetState, ViariaEstadoActivoApi> = { operational: "operativo", damaged: "danado", missing: "ausente", removed: "retirado" }

const PRIORITY_OF_API: Record<ViariaPrioridadApi, IssuePriority> = { urgente: "urgent", alta: "high", normal: "normal" }
const PRIORITY_TO_API: Record<IssuePriority, ViariaPrioridadApi> = { urgent: "urgente", high: "alta", normal: "normal" }

const ISSUE_STATE_OF_API: Record<ViariaEstadoIncidenciaApi, IssueState> = { pendiente: "pending", en_revision: "review", resuelta: "resolved" }

const WORK_STATE_OF_API: Record<ViariaEstadoObraApi, WorkState> = {
  programada: "scheduled",
  en_curso: "active",
  en_pausa: "paused",
  finalizada: "finished",
  cancelada: "cancelled",
}

const DIRECTION_OF_API: Record<ViariaSentidoCierreApi, Direction> = { both: "both", ab: "ab", ba: "ba" }
const DIRECTION_TO_API: Record<Direction, ViariaSentidoCierreApi> = { both: "both", ab: "ab", ba: "ba" }

/** Action of the ledger → the name the domain labels (`KNOWN_ACTIONS`). Unknown names pass through as «Actuación». */
const ACTION_OF_API: Record<string, string> = {
  "via.crear": "road.create",
  "via.editar": "road.update",
  "via.retirar": "road.withdraw",
  "activo.crear": "asset.create",
  "activo.editar": "asset.update",
  "activo.retirar": "asset.withdraw",
  "incidencia.crear": "issue.report",
  "incidencia.editar": "issue.edit",
  "incidencia.revisar": "issue.review",
  "incidencia.resolver": "issue.resolved",
  "incidencia.reabrir": "issue.pending",
  "obra.crear": "work.schedule",
  "obra.iniciar": "work.active",
  "obra.reanudar": "work.active",
  "obra.pausar": "work.paused",
  "obra.finalizar": "work.finished",
  "obra.cancelar": "work.cancelled",
}

/** Codes of the viaria API as the web reads them (`ApiError.envelope.error`). Anything else is generic. */
export const VIARIA_ERROR_CODES = [
  "REVISION_CONFLICT",
  "VIA_CODE_TAKEN",
  "INCIDENT_ALREADY_OPEN",
  "WORK_ALREADY_ACTIVE",
  "ISSUE_HAS_ACTIVE_WORK",
  "INVALID_TRANSITION",
] as const
export type ViariaErrorCode = (typeof VIARIA_ERROR_CODES)[number]

/** The stable code of a failed call, or null. Reads `envelope.error`, where the exception filter puts `errorCode`. */
export function apiErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("envelope" in error)) return null
  const envelope = (error as { envelope?: { error?: unknown } }).envelope
  return typeof envelope?.error === "string" ? envelope.error : null
}

export function knownViariaError(code: string | null): ViariaErrorCode | null {
  return (VIARIA_ERROR_CODES as readonly string[]).includes(code ?? "") ? (code as ViariaErrorCode) : null
}

// ── Dates ────────────────────────────────────────────────────────────────────

/** The calendar day of an API timestamp (UTC), as the domain stores it. */
export const dayOf = (iso: string): string => iso.slice(0, 10)

/** A calendar day sent as the API's datetime (start of the day, UTC). */
export const isoOfDay = (day: string): string => `${day}T00:00:00.000Z`

// ── Writes (domain → API) ────────────────────────────────────────────────────

export function viaWriteOf(draft: RoadDraft): ViariaViaWrite {
  const speed = draft.speed.trim()
  return {
    code: normalizeRoadCode(draft.code),
    name: draft.name.trim(),
    category: draft.category,
    ownership: OWNER_TO_API[draft.owner],
    requestedSpeed: speed === "" ? null : Number(speed),
  }
}

export function assetStateToApi(state: AssetState): ViariaEstadoActivoApi {
  return ASSET_STATE_TO_API[state]
}

export function incidentWriteOf(draft: IssueDraft, segmentKey: string, anomaly: ViariaAnomaliaApi | null): ViariaIncidenciaWrite {
  const description = draft.detail.trim() || draft.title.trim()
  return {
    title: draft.title.trim(),
    priority: PRIORITY_TO_API[draft.priority],
    segmentKey,
    assetId: draft.assetId === null ? null : Number(draft.assetId),
    anomaly,
    description,
    evidenceText: draft.evidence?.trim() || null,
    cutConfirmed: draft.cutConfirmed,
  }
}

export function workWriteOf(draft: WorkDraft, segmentKey: string): ViariaObraWrite {
  const direction = draft.closureDirection ?? "both"
  return {
    action: draft.title.trim(),
    segmentKey,
    origin: draft.issueId === null ? "manual" : "issue",
    incidentId: draft.issueId === null ? null : Number(draft.issueId),
    plannedStart: isoOfDay(draft.startDate),
    plannedEnd: isoOfDay(draft.endDate),
    reason: draft.reason.trim(),
    closesRoad: draft.closes,
    closureDirection: draft.closes ? DIRECTION_TO_API[direction] : null,
  }
}

/** The API action of a work transition, given the state the work is in. Pausing and resuming are different actions. */
export function workActionFor(to: "active" | "paused" | "finished" | "cancelled", from: WorkState): ViariaAccionObraApi {
  if (to === "active") return from === "paused" ? "reanudar" : "iniciar"
  if (to === "paused") return "pausar"
  if (to === "finished") return "finalizar"
  return "cancelar"
}

export function issueActionFor(to: IssueState, from: IssueState): ViariaAccionIncidenciaApi | null {
  if (to === "review" && from === "pending") return "revisar"
  if (to === "resolved" && from === "review") return "resolver"
  if (to === "pending" && from === "resolved") return "reabrir"
  return null
}

export const incidentPriorityToApi = (p: IssuePriority): ViariaPrioridadApi => PRIORITY_TO_API[p]

// ── Reads (API → domain) ─────────────────────────────────────────────────────

/** Identity of a record in the domain: `road:<code>`, the API numeric id as a string. */
export type RecordKind = "road" | "asset" | "issue" | "work"

export interface ViariaRecords {
  vias: ViariaVia[]
  activos: ViariaActivo[]
  incidencias: ViariaIncidencia[]
  obras: ViariaObra[]
  carteles: Cartel[]
  auditoria: ViariaAuditoriaRow[]
}

export interface ViariaRefs {
  /** The revision token to send as `expectedRevision` for a record, or undefined when the record is not loaded. */
  revisionOf(kind: RecordKind, id: string): string | undefined
  /** The API id of the road registered under this domain road, or undefined for a road that only Roads knows. */
  viaIdOf(roadId: string): number | undefined
}

export interface ViariaView {
  net: Network
  refs: ViariaRefs
  /** Records whose link Roads does not publish: they are not drawn, and the screens say how many. */
  unplaced: number
}

const rk = (kind: RecordKind, id: string) => `${kind}|${id}`

const STATE_OF_API: Record<string, string> = {
  ...ASSET_STATE_OF_API,
  ...ISSUE_STATE_OF_API,
  ...WORK_STATE_OF_API,
}
const PRIORITY_LABEL_OF_API: Record<string, string> = { urgente: "urgent", alta: "high", normal: "normal" }

/**
 * Builds the domain network from the live Roads map and the API records. The links come from Roads; every record is
 * joined to its link by the Roads key (`segmentKey`), and a record whose key Roads does not publish is counted, not drawn.
 */
export function buildViariaView(map: RoadMap, records: ViariaRecords): ViariaView {
  const segmentOfKey = new Map<string, string>()
  for (const [segmentId, key] of map.keys) segmentOfKey.set(key, segmentId)

  const revisions = new Map<string, string>()
  const viaIds = new Map<string, number>()
  let unplaced = 0

  // Roads: the registered road data replaces the neutral values Roads gives, joined by code.
  const roads: Road[] = map.net.roads.map((r) => ({ ...r }))
  const roadByCode = new Map(roads.map((r) => [normalizeRoadCode(r.code), r] as const))
  for (const via of records.vias) {
    const code = normalizeRoadCode(via.code)
    const existing = roadByCode.get(code)
    const road: Road = existing ?? { id: `road:${code}`, code, name: via.name, category: via.category, owner: "teras", requestedSpeed: null }
    road.name = via.name
    road.category = via.category
    road.owner = OWNER_OF_API[via.ownership]
    road.requestedSpeed = via.requestedSpeed
    if (!existing) {
      roads.push(road)
      roadByCode.set(code, road)
    }
    viaIds.set(road.id, via.id)
    revisions.set(rk("road", road.id), via.revision)
  }

  const assets: Asset[] = []
  for (const a of records.activos) {
    const segmentId = segmentOfKey.get(a.segmentKey)
    if (!segmentId) {
      unplaced++
      continue
    }
    const id = String(a.id)
    assets.push({
      id,
      kind: a.type,
      segmentId,
      at: a.positionPercent,
      facing: a.direction,
      state: ASSET_STATE_OF_API[a.state],
      signId: a.signId === null ? null : String(a.signId),
    })
    revisions.set(rk("asset", id), a.revision)
  }

  const issues: Issue[] = []
  for (const i of records.incidencias) {
    const segmentId = segmentOfKey.get(i.segmentKey)
    if (!segmentId) {
      unplaced++
      continue
    }
    const id = String(i.id)
    issues.push({
      id,
      title: i.title,
      priority: PRIORITY_OF_API[i.priority],
      segmentId,
      assetId: i.assetId === null ? null : String(i.assetId),
      state: ISSUE_STATE_OF_API[i.state],
      cutConfirmed: i.cutConfirmed,
      detail: i.description,
      ...(i.evidenceText ? { evidence: i.evidenceText } : {}),
    })
    revisions.set(rk("issue", id), i.revision)
  }

  const works: Work[] = []
  for (const o of records.obras) {
    const segmentId = segmentOfKey.get(o.segmentKey)
    if (!segmentId) {
      unplaced++
      continue
    }
    const id = String(o.id)
    works.push({
      id,
      title: o.action,
      segmentId,
      issueId: o.incidentId === null ? null : String(o.incidentId),
      closes: o.closesRoad,
      closureDirection: o.closureDirection ? DIRECTION_OF_API[o.closureDirection] : null,
      state: WORK_STATE_OF_API[o.state],
      startDate: dayOf(o.plannedStart),
      endDate: dayOf(o.plannedEnd),
      reason: o.reason,
    })
    revisions.set(rk("work", id), o.revision)
  }

  // A Roads cause that names its work or incident gets that id back, so the views link it to the record.
  const causes: Cause[] = map.net.causes.map((c) => {
    const source = parseCauseSource(c.reason)
    return source ? { ...c, sourceId: source.sourceId } : c
  })

  const signs: Sign[] = records.carteles.map((c) => ({
    id: String(c.id),
    name: c.name,
    roadCode: c.highway,
    rows: c.destinations.map((d) => ({ destination: d.dest, distance: d.dist, direction: signDirectionOf(d.dir) ?? "straight" })),
    origin: "manual",
  }))

  const net: Network = {
    version: map.net.version,
    roads,
    nodes: map.net.nodes,
    segments: map.net.segments,
    causes,
    roundabouts: map.net.roundabouts,
    assets,
    signs,
    issues,
    works,
    audit: records.auditoria.map(auditEntryOf),
  }

  return {
    net,
    refs: {
      revisionOf: (kind, id) => revisions.get(rk(kind, id)),
      viaIdOf: (roadId) => viaIds.get(roadId),
    },
    unplaced,
  }
}

// ── Ledger ───────────────────────────────────────────────────────────────────

/** Targets of the ledger that name a record of this network: a road, an incident, a work. Others keep their text. */
function targetIdOf(target: string): string {
  const incident = /^incidencia #(\d+)$/.exec(target)
  if (incident) return incident[1]
  const work = /^obra #(\d+)/.exec(target)
  if (work) return work[1]
  const road = /^vía (\S+)$/.exec(target)
  if (road) return `road:${normalizeRoadCode(road[1])}`
  return target
}

const show = (value: unknown): string | null => {
  if (value === null || value === undefined) return null
  if (typeof value === "boolean") return value ? "true" : "false"
  return String(value)
}

/** Field-by-field before and after from the snapshots the API writes. Codes of state and priority read as the domain's. */
function changesOf(metadata: ViariaAuditoriaRow["metadata"]): AuditChange[] {
  if (!metadata) return []
  const before = metadata.before ?? {}
  const after = metadata.after ?? {}
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return fields
    .map((field) => {
      const translate = (value: unknown) => {
        const text = show(value)
        if (text === null) return null
        if (field === "state") return STATE_OF_API[text] ?? text
        if (field === "priority") return PRIORITY_LABEL_OF_API[text] ?? text
        return text
      }
      return { field, before: translate(before[field]), after: translate(after[field]) }
    })
    .filter((c) => c.before !== c.after)
}

export function auditEntryOf(row: ViariaAuditoriaRow): AuditEntry {
  return {
    version: row.id,
    at: row.createdAt,
    actor: row.actor?.username ?? "—",
    action: ACTION_OF_API[row.action] ?? row.action,
    targetId: targetIdOf(row.target),
    reason: "",
    changes: changesOf(row.metadata),
  }
}

/** The domain value of an API enum, for the views that need it directly. */
export const toDomain = {
  owner: (v: ViariaTitularidadApi): RoadOwner => OWNER_OF_API[v],
  assetState: (v: ViariaEstadoActivoApi): AssetState => ASSET_STATE_OF_API[v],
  issueState: (v: ViariaEstadoIncidenciaApi): IssueState => ISSUE_STATE_OF_API[v],
  workState: (v: ViariaEstadoObraApi): WorkState => WORK_STATE_OF_API[v],
  priority: (v: ViariaPrioridadApi): IssuePriority => PRIORITY_OF_API[v],
}
