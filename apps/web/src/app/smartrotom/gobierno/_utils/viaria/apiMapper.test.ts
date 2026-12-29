import { describe, expect, it } from "vitest"
import type { ViariaActivo, ViariaAuditoriaRow, ViariaIncidencia, ViariaObra, ViariaVia } from "@/services/api/smartrotom/gobiernoService"
import type { Cartel } from "../../_types"
import type { Network } from "../../_types/viaria"
import type { RoadMap } from "./roadAdapter"
import { causeReason } from "./closure"
import { apiErrorCode, auditEntryOf, buildViariaView, dayOf, incidentWriteOf, isoOfDay, issueActionFor, knownViariaError, viaWriteOf, workActionFor, workWriteOf, type ViariaRecords } from "./apiMapper"
import type { RoadDraft } from "./roads"
import type { IssueDraft } from "./issues"
import type { WorkDraft } from "./works"

const KEY_A = "0,0/s>40,0/w"
const KEY_B = "40,0/s>80,0/w"

function mapOf(): RoadMap {
  const net: Network = {
    version: 7,
    roads: [{ id: "road:A-1", code: "A-1", name: "Ruta de Roads", category: "rural", owner: "teras", requestedSpeed: null }],
    nodes: [
      { id: "n0", name: "Norte", code: "N", roadId: "road:A-1", at: { x: 0, z: 0 }, advertised: true, roundabout: false },
      { id: "n1", name: "Sur", code: "S", roadId: "road:A-1", at: { x: 40, z: 0 }, advertised: true, roundabout: false },
      { id: "n2", name: "Este", code: "E", roadId: "road:A-1", at: { x: 80, z: 0 }, advertised: true, roundabout: false },
    ],
    segments: [
      { id: "s0", roadId: "road:A-1", from: "n0", to: "n1", length: 40, samples: [] },
      { id: "s1", roadId: "road:A-1", from: "n1", to: "n2", length: 40, samples: [] },
    ],
    causes: [
      { id: "cause:1", kind: "work", segmentId: "s0", direction: "both", reason: causeReason("work", "12", "Firme"), by: "", sourceId: null },
      { id: "cause:2", kind: "manual", segmentId: "s1", direction: "ab", reason: "Cierre manual", by: "", sourceId: null },
    ],
    roundabouts: [],
    assets: [],
    signs: [],
    issues: [],
    works: [],
    audit: [],
  }
  return { net, keys: new Map([["s0", KEY_A], ["s1", KEY_B]]), causes: true, revision: 7 }
}

const via = (over: Partial<ViariaVia> = {}): ViariaVia => ({
  id: 3,
  code: "a-1",
  name: "Autovía del Norte",
  category: "autopista",
  ownership: "gobierno",
  requestedSpeed: 90,
  revision: "2026-12-17T10:00:00.000Z",
  createdBy: null,
  createdAt: "2026-12-17T09:00:00.000Z",
  ...over,
})

const activo = (over: Partial<ViariaActivo> = {}): ViariaActivo => ({
  id: 5,
  type: "gantry",
  segmentKey: KEY_A,
  positionPercent: 40,
  direction: "ab",
  state: "danado",
  signId: 9,
  revision: "2026-12-17T11:00:00.000Z",
  createdBy: null,
  createdAt: "2026-12-17T09:00:00.000Z",
  ...over,
})

const incidencia = (over: Partial<ViariaIncidencia> = {}): ViariaIncidencia => ({
  id: 4,
  title: "Bache",
  priority: "urgente",
  segmentKey: KEY_B,
  assetId: null,
  anomaly: null,
  description: "Hundimiento en el carril derecho",
  evidenceText: null,
  evidenceUrl: null,
  cutConfirmed: true,
  state: "en_revision",
  revision: "2026-12-17T12:00:00.000Z",
  createdBy: null,
  createdAt: "2026-12-17T09:00:00.000Z",
  ...over,
})

const obra = (over: Partial<ViariaObra> = {}): ViariaObra => ({
  id: 12,
  action: "Renovación del firme",
  segmentKey: KEY_A,
  origin: "issue",
  incidentId: 4,
  plannedStart: "2026-12-18T00:00:00.000Z",
  plannedEnd: "2026-12-20T00:00:00.000Z",
  reason: "Firme deteriorado",
  closesRoad: true,
  closureDirection: "ab",
  state: "en_curso",
  closureStatus: "pendiente_de_aplicar",
  revision: "2026-12-17T13:00:00.000Z",
  createdBy: null,
  createdAt: "2026-12-17T09:00:00.000Z",
  ...over,
})

const records = (over: Partial<ViariaRecords> = {}): ViariaRecords => ({
  vias: [],
  activos: [],
  incidencias: [],
  obras: [],
  carteles: [],
  auditoria: [],
  ...over,
})

describe("error codes", () => {
  it("reads the stable code from the envelope the exception filter writes", () => {
    expect(apiErrorCode({ envelope: { statusCode: 409, error: "REVISION_CONFLICT", message: "…" } })).toBe("REVISION_CONFLICT")
  })

  it("reads nothing from other failures", () => {
    expect(apiErrorCode(new Error("boom"))).toBeNull()
    expect(apiErrorCode({ envelope: { error: 7 } })).toBeNull()
    expect(apiErrorCode(null)).toBeNull()
  })

  it("accepts only the codes the screens translate", () => {
    expect(knownViariaError("INCIDENT_ALREADY_OPEN")).toBe("INCIDENT_ALREADY_OPEN")
    expect(knownViariaError("HTTP_EXCEPTION")).toBeNull()
    expect(knownViariaError(null)).toBeNull()
  })
})

describe("dates", () => {
  it("reads the calendar day and sends it as the start of that day", () => {
    expect(dayOf("2026-12-18T00:00:00.000Z")).toBe("2026-12-18")
    expect(isoOfDay("2026-12-18")).toBe("2026-12-18T00:00:00.000Z")
  })
})

describe("writes (domain → API)", () => {
  const draft: RoadDraft = { code: " a-1 ", name: " Ruta ", category: "nacional", owner: "teras", speed: "" }

  it("normalises the code, maps the owner and sends no speed when blank", () => {
    expect(viaWriteOf(draft)).toEqual({ code: "A-1", name: "Ruta", category: "nacional", ownership: "gobierno", requestedSpeed: null })
  })

  it("sends a typed speed as a number", () => {
    expect(viaWriteOf({ ...draft, speed: "90" }).requestedSpeed).toBe(90)
  })

  it("sends the incident with its asset as a number and the title when the detail is empty", () => {
    const d: IssueDraft = { title: "Bache", priority: "urgent", segmentId: "s0", assetId: "5", detail: "  ", cutConfirmed: true }
    expect(incidentWriteOf(d, KEY_A, "danado")).toEqual({
      title: "Bache",
      priority: "urgente",
      segmentKey: KEY_A,
      assetId: 5,
      anomaly: "danado",
      description: "Bache",
      evidenceText: null,
      cutConfirmed: true,
    })
  })

  it("sends the evidence in its own field, apart from the detail", () => {
    const d: IssueDraft = { title: "Bache", priority: "normal", segmentId: "s0", assetId: null, detail: "Junto al puente", evidence: " Foto del puesto ", cutConfirmed: false }
    expect(incidentWriteOf(d, KEY_A, null)).toMatchObject({ description: "Junto al puente", evidenceText: "Foto del puesto" })
  })

  it("schedules a work from an incident with its direction, and sends no direction when it does not close", () => {
    const d: WorkDraft = { title: "Firme", segmentId: "s0", issueId: "4", closes: true, closureDirection: "ba", startDate: "2026-12-18", endDate: "2026-12-20", reason: "Firme" }
    expect(workWriteOf(d, KEY_A)).toMatchObject({ origin: "issue", incidentId: 4, closesRoad: true, closureDirection: "ba", plannedStart: "2026-12-18T00:00:00.000Z" })
    expect(workWriteOf({ ...d, issueId: null, closes: false }, KEY_A)).toMatchObject({ origin: "manual", incidentId: null, closureDirection: null })
  })

  it("names the API action of each transition from the state it starts in", () => {
    expect(workActionFor("active", "scheduled")).toBe("iniciar")
    expect(workActionFor("active", "paused")).toBe("reanudar")
    expect(workActionFor("paused", "active")).toBe("pausar")
    expect(workActionFor("finished", "active")).toBe("finalizar")
    expect(workActionFor("cancelled", "scheduled")).toBe("cancelar")
  })

  it("names the incident transitions and refuses the others", () => {
    expect(issueActionFor("review", "pending")).toBe("revisar")
    expect(issueActionFor("resolved", "review")).toBe("resolver")
    expect(issueActionFor("pending", "resolved")).toBe("reabrir")
    expect(issueActionFor("resolved", "pending")).toBeNull()
  })
})

describe("reads (API → domain)", () => {
  it("joins every record to its link by the Roads key and keeps the revision of each", () => {
    const view = buildViariaView(mapOf(), records({ vias: [via()], activos: [activo()], incidencias: [incidencia()], obras: [obra()] }))
    expect(view.net.assets).toEqual([expect.objectContaining({ id: "5", segmentId: "s0", state: "damaged", facing: "ab", signId: "9" })])
    expect(view.net.issues).toEqual([expect.objectContaining({ id: "4", segmentId: "s1", priority: "urgent", state: "review", cutConfirmed: true, detail: "Hundimiento en el carril derecho" })])
    expect(view.net.works).toEqual([expect.objectContaining({ id: "12", segmentId: "s0", issueId: "4", closes: true, closureDirection: "ab", state: "active", startDate: "2026-12-18" })])
    expect(view.refs.revisionOf("asset", "5")).toBe("2026-12-17T11:00:00.000Z")
    expect(view.refs.revisionOf("work", "12")).toBe("2026-12-17T13:00:00.000Z")
    expect(view.unplaced).toBe(0)
  })

  it("counts, and does not draw, a record whose key Roads does not publish", () => {
    const view = buildViariaView(mapOf(), records({ activos: [activo({ segmentKey: "9,9/s>1,1/w" })], obras: [obra({ segmentKey: "9,9/s>1,1/w" })] }))
    expect(view.net.assets).toHaveLength(0)
    expect(view.net.works).toHaveLength(0)
    expect(view.unplaced).toBe(2)
  })

  it("replaces Roads' neutral values with the registered road, matched by code", () => {
    const view = buildViariaView(mapOf(), records({ vias: [via({ code: "A-1", name: "Autovía del Norte", category: "autopista", ownership: "concesion", requestedSpeed: 90 })] }))
    expect(view.net.roads).toEqual([expect.objectContaining({ id: "road:A-1", name: "Autovía del Norte", category: "autopista", owner: "concesion", requestedSpeed: 90 })])
    expect(view.refs.viaIdOf("road:A-1")).toBe(3)
  })

  it("adds a registered road that no link uses yet, with its API id", () => {
    const view = buildViariaView(mapOf(), records({ vias: [via({ code: "b-7", name: "Camino" })] }))
    expect(view.net.roads.map((r) => r.id)).toEqual(["road:A-1", "road:B-7"])
    expect(view.refs.viaIdOf("road:B-7")).toBe(3)
  })

  it("reads the work or incident a Roads cause belongs to from its reason", () => {
    const view = buildViariaView(mapOf(), records())
    const work = view.net.causes.find((c) => c.id === "cause:1")
    expect(work?.sourceId).toBe("12")
    expect(view.net.causes.find((c) => c.id === "cause:2")?.sourceId).toBeNull()
  })

  it("maps the signs from the saved cartels with their directions", () => {
    const cartel = {
      id: 9,
      name: "Norte",
      highway: "A-1",
      destinations: [{ dest: "Villa Oeste", dist: 120, dir: "recto" }],
    } as unknown as Cartel
    const view = buildViariaView(mapOf(), records({ carteles: [cartel] }))
    expect(view.net.signs).toEqual([{ id: "9", name: "Norte", roadCode: "A-1", rows: [{ destination: "Villa Oeste", distance: 120, direction: "straight" }], origin: "manual" }])
  })
})

describe("ledger", () => {
  const row = (over: Partial<ViariaAuditoriaRow> = {}): ViariaAuditoriaRow => ({
    id: 31,
    actorUuid: "u-1",
    actor: { uuid: "u-1", username: "Luis" },
    action: "obra.iniciar",
    target: "obra #12: Renovación del firme",
    dep: "viaria",
    source: "gobierno",
    createdAt: "2026-12-17T13:00:00.000Z",
    metadata: { before: { state: "en_curso" }, after: { state: "en_pausa" } },
    ...over,
  })

  it("maps the action to the label the screen knows, the version to the row id, the target to the work", () => {
    const entry = auditEntryOf(row({ action: "obra.reanudar", metadata: { before: { state: "en_pausa" }, after: { state: "en_curso" } } }))
    expect(entry).toMatchObject({ version: 31, action: "work.active", actor: "Luis", targetId: "12", reason: "" })
  })

  it("translates codes of state in the before and after values", () => {
    expect(auditEntryOf(row()).changes).toEqual([{ field: "state", before: "active", after: "paused" }])
  })

  it("keeps an unknown action and an unparsed target as they are", () => {
    expect(auditEntryOf(row({ action: "x.y", target: "activo gantry en seg" }))).toMatchObject({ action: "x.y", targetId: "activo gantry en seg" })
  })

  it("reads no changes from a row without a snapshot", () => {
    expect(auditEntryOf(row({ metadata: null })).changes).toEqual([])
  })
})

describe("cause marker round trip", () => {
  it("a marker written for a work is the one the reads recognise", () => {
    const view = buildViariaView(mapOf(), records())
    expect(view.net.causes.some((c) => c.sourceId === "12")).toBe(true)
  })
})
