import {
  rotomAuthedGETOrThrow as rotomGET,
  rotomAuthedPOSTOrThrow as rotomPOST,
  rotomAuthedPATCHOrThrow as rotomPATCH,
  rotomAuthedDELETEOrThrow as rotomDELETE,
} from "@/services/boffAPI"
import type { Me, Tramites } from "@/app/smartrotom/gobierno/_types"

// Transport for /smartrotom/gobierno. Every read AND write is authed (staff and self reads
// need a login, writes carry @UseGuards(JwtAuthGuard, RolesGuard)) — the plain rotom*
// helpers send no Bearer and 401. The officer on a write comes from the session, never the body.
// Gobierno writes are on the MinecraftMiddleware exclude list, but `server` rides along
// harmlessly since the DTOs extend BaseDto.
//
// The API is namespaced BY DEPARTMENT — `smartrotom/gobierno/urbanismo/zonas`, not
// `smartrotom/gobierno/zonas`. Only the cross-department reads (anuncios, auditoria,
// counters) sit at the bare root. These constants exist so a path can never drift again.
const URB = "/gobierno/urbanismo"
const SEG = "/gobierno/seguridad"
const HAC = "/gobierno/hacienda"
const JUS = "/gobierno/justicia"
const POB = "/gobierno/poblacion"
const ADM = "/gobierno/administracion"
const EVT = "/gobierno/eventos"

const qs = (params?: Record<string, string | number | boolean | undefined | null>): string => {
  if (!params) return ""
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  if (!entries.length) return ""
  return `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()}`
}

type Query = Record<string, string | number | boolean | undefined | null>

// ── Red viaria · DTO locales (SL3/SL4) ────────────────────────────────────────
// Transcritos de apps/api/src/api/smartrotom/gobierno/administracion/viaria (entities y dto). Los enums viajan en
// español ASCII; la traducción al dominio vive en _utils/viaria/apiMapper.ts. `revision` es el `updatedAt` de la
// fila: se devuelve tal cual como `expectedRevision`. No se usa `packages/shared`.

export interface ViariaPerson {
  uuid: string
  username?: string | null
}

export type ViariaCategoriaApi = "referencia" | "autopista" | "nacional" | "comarcal" | "rural" | "urbana"
export type ViariaTitularidadApi = "gobierno" | "municipio" | "concesion"

export interface ViariaVia {
  id: number
  code: string
  name: string
  category: ViariaCategoriaApi
  ownership: ViariaTitularidadApi
  requestedSpeed: number | null
  revision: string
  createdBy: ViariaPerson | null
  createdAt: string
}

export interface ViariaViaWrite {
  code: string
  name: string
  category: ViariaCategoriaApi
  ownership: ViariaTitularidadApi
  requestedSpeed?: number | null
}

export type ViariaTipoActivoApi =
  | "gantry"
  | "speedLimit"
  | "yield"
  | "guardrail"
  | "lighting"
  | "crossing"
  | "signal"
  | "directionSign"
  | "bridge"
  | "tunnel"
  | "pavement"
  | "beacon"
export type ViariaEstadoActivoApi = "operativo" | "danado" | "ausente" | "retirado"
export type ViariaSentidoApi = "ab" | "ba"

export interface ViariaActivo {
  id: number
  type: ViariaTipoActivoApi
  segmentKey: string
  positionPercent: number
  direction: ViariaSentidoApi
  state: ViariaEstadoActivoApi
  signId: number | null
  revision: string
  createdBy: ViariaPerson | null
  createdAt: string
}

export interface ViariaActivoWrite {
  type: ViariaTipoActivoApi
  segmentKey: string
  positionPercent: number
  direction: ViariaSentidoApi
  state?: ViariaEstadoActivoApi
  signId?: number | null
}

export type ViariaPrioridadApi = "urgente" | "alta" | "normal"
export type ViariaEstadoIncidenciaApi = "pendiente" | "en_revision" | "resuelta"
export type ViariaAnomaliaApi = "danado" | "ausente"

export interface ViariaIncidencia {
  id: number
  title: string
  priority: ViariaPrioridadApi
  segmentKey: string
  assetId: number | null
  anomaly: ViariaAnomaliaApi | null
  description: string
  evidenceText: string | null
  evidenceUrl: string | null
  cutConfirmed: boolean
  state: ViariaEstadoIncidenciaApi
  revision: string
  createdBy: ViariaPerson | null
  createdAt: string
}

export interface ViariaIncidenciaWrite {
  title: string
  priority?: ViariaPrioridadApi
  segmentKey: string
  assetId?: number | null
  anomaly?: ViariaAnomaliaApi | null
  description: string
  evidenceText?: string | null
  evidenceUrl?: string | null
  cutConfirmed?: boolean
}

export interface ViariaIncidenciaPatch {
  title?: string
  priority?: ViariaPrioridadApi
  description?: string
  evidenceText?: string | null
  evidenceUrl?: string | null
  cutConfirmed?: boolean
  expectedRevision: string
}

export type ViariaAccionIncidenciaApi = "revisar" | "resolver" | "reabrir"
export type ViariaAccionObraApi = "iniciar" | "pausar" | "reanudar" | "finalizar" | "cancelar"
export type ViariaEstadoObraApi = "programada" | "en_curso" | "en_pausa" | "finalizada" | "cancelada"
export type ViariaSentidoCierreApi = "both" | "ab" | "ba"

export interface ViariaObraHistorial {
  id: number
  at: string
  actor: ViariaPerson | null
  from: string | null
  to: string
  reason: string | null
}

export interface ViariaObra {
  id: number
  action: string
  segmentKey: string
  origin: "manual" | "issue"
  incidentId: number | null
  plannedStart: string
  plannedEnd: string
  reason: string
  closesRoad: boolean
  closureDirection: ViariaSentidoCierreApi | null
  state: ViariaEstadoObraApi
  /** Solo indica que la obra activa cierra el tramo. No dice si Roads ya lo aplicó: eso lo lee la web de la red. */
  closureStatus: "pendiente_de_aplicar" | null
  revision: string
  createdBy: ViariaPerson | null
  createdAt: string
  /** Solo en el detalle, la más antigua primero. */
  history?: ViariaObraHistorial[]
}

export interface ViariaObraWrite {
  action: string
  segmentKey: string
  origin: "manual" | "issue"
  incidentId?: number | null
  plannedStart: string
  plannedEnd: string
  reason: string
  closesRoad?: boolean
  closureDirection?: ViariaSentidoCierreApi | null
}

export interface ViariaAuditoriaRow {
  id: number
  actorUuid: string
  actor: ViariaPerson | null
  action: string
  target: string
  dep: string
  source: string
  createdAt: string
  metadata?: { before?: Record<string, unknown> | null; after?: Record<string, unknown> | null } | null
}

export interface ViariaAuditoriaPage {
  items: ViariaAuditoriaRow[]
  total: number
  page: number
  pageSize: number
}

const rid = (regionId: string) => encodeURIComponent(regionId)

export class GobiernoService {
  /** The signed-in citizen's own gobierno profile (shape: server me/entities/me.entity.ts). */
  static me = () => rotomGET<Me>("/gobierno/me")
  /** The signed-in citizen's own pending tramites. */
  static tramites = () => rotomGET<Tramites>("/gobierno/me/tramites")

  /** The four pending-work counts the sidebar badges read, in one call. */
  static counters = () => rotomGET<unknown>("/gobierno/counters")

  // ── Urbanismo ──────────────────────────────────────────────────────────────
  static zonas = (q?: Query) => rotomGET<unknown>(`${URB}/zonas${qs(q)}`)
  static createZona = (body: unknown) => rotomPOST<unknown>(`${URB}/zonas`, body)
  static updateZona = (id: number, body: unknown) => rotomPATCH<unknown>(`${URB}/zonas/${id}`, body)
  static deleteZona = (id: number) => rotomDELETE<unknown>(`${URB}/zonas/${id}`)

  static parcelas = (q?: Query) => rotomGET<unknown>(`${URB}/parcelas${qs(q)}`)
  static parcela = (regionId: string) => rotomGET<unknown>(`${URB}/parcelas/${rid(regionId)}`)
  static updateParcela = (regionId: string, body: unknown) =>
    rotomPATCH<unknown>(`${URB}/parcelas/${rid(regionId)}`, body)
  static parcelaHistorial = (regionId: string) => rotomGET<unknown>(`${URB}/parcelas/${rid(regionId)}/historial`)
  /** Reassign, free or seize a plot: the game owner is set first (503 when it does not answer, nothing recorded). */
  static changeTitular = (regionId: string, body: unknown) =>
    rotomPOST<unknown>(`${URB}/parcelas/${rid(regionId)}/titular`, body)
  static addParcelaHistorial = (regionId: string, body: unknown) =>
    rotomPOST<unknown>(`${URB}/parcelas/${rid(regionId)}/historial`, body)
  /** The aggregate ownership-change register across every plot in Teras. */
  static historial = (q?: Query) => rotomGET<unknown>(`${URB}/historial${qs(q)}`)

  static subastas = (q?: Query) => rotomGET<unknown>(`${URB}/subastas${qs(q)}`)
  static subasta = (id: number) => rotomGET<unknown>(`${URB}/subastas/${id}`)
  static createSubasta = (body: unknown) => rotomPOST<unknown>(`${URB}/subastas`, body)
  static updateSubasta = (id: number, body: unknown) => rotomPATCH<unknown>(`${URB}/subastas/${id}`, body)
  static puja = (id: number, body: unknown) => rotomPOST<unknown>(`${URB}/subastas/${id}/puja`, body)
  static closeSubasta = (id: number) => rotomPOST<unknown>(`${URB}/subastas/${id}/close`, {})

  // ── Seguridad ──────────────────────────────────────────────────────────────
  static denuncias = (q?: Query) => rotomGET<unknown>(`${SEG}/denuncias${qs(q)}`)
  static createDenuncia = (body: unknown) => rotomPOST<unknown>(`${SEG}/denuncias`, body)
  static updateDenuncia = (id: number, body: unknown) => rotomPATCH<unknown>(`${SEG}/denuncias/${id}`, body)
  static resolveDenuncia = (id: number, body: unknown) => rotomPATCH<unknown>(`${SEG}/denuncias/${id}/resolve`, body)
  /** The reporter closes their own pending or in-review report; there is no undo. */
  static withdrawDenuncia = (id: number) => rotomPOST<unknown>(`${SEG}/denuncias/${id}/withdraw`, {})

  static buscados = (q?: Query) => rotomGET<unknown>(`${SEG}/buscados${qs(q)}`)
  static createBuscado = (body: unknown) => rotomPOST<unknown>(`${SEG}/buscados`, body)
  static updateBuscado = (id: number, body: unknown) => rotomPATCH<unknown>(`${SEG}/buscados/${id}`, body)
  /** Pays the bounty out of the treasury to the chosen payee (an aviso's sender, the captor or nobody) — a real StarBank transfer. */
  static captureBuscado = (id: number, body: unknown) => rotomPOST<unknown>(`${SEG}/buscados/${id}/capture`, body)

  /** A citizen's sighting of a wanted person. */
  static createAviso = (id: number, body: { place: string; text: string }) => rotomPOST<unknown>(`${SEG}/buscados/${id}/avisos`, body)
  /** Staff read: pending, confirmed and discarded sightings. */
  static avisos = (q?: Query) => rotomGET<unknown>(`${SEG}/avisos${qs(q)}`)
  static resolveAviso = (id: number, body: { action: "confirm" | "discard"; note?: string }) =>
    rotomPATCH<unknown>(`${SEG}/avisos/${id}`, body)

  static patrullas = () => rotomGET<unknown>(`${SEG}/patrullas`)
  static createPatrulla = (body: unknown) => rotomPOST<unknown>(`${SEG}/patrullas`, body)
  static updatePatrulla = (id: number, body: unknown) => rotomPATCH<unknown>(`${SEG}/patrullas/${id}`, body)
  static deletePatrulla = (id: number) => rotomDELETE<unknown>(`${SEG}/patrullas/${id}`)
  static bitacora = (q?: Query) => rotomGET<unknown>(`${SEG}/bitacora${qs(q)}`)
  static addBitacora = (body: unknown) => rotomPOST<unknown>(`${SEG}/bitacora`, body)
  /** Officers on duty: the count for everyone, the roster for staff. */
  static servicio = () => rotomGET<unknown>(`${SEG}/servicio`)
  /** Enter or leave duty (idempotent); the session's officer, never a uuid from the body. */
  static setServicio = (on: boolean) => rotomPOST<unknown>(`${SEG}/servicio`, { on })

  // ── Hacienda ───────────────────────────────────────────────────────────────
  static multas = (q?: Query) => rotomGET<unknown>(`${HAC}/multas${qs(q)}`)
  static createMulta = (body: unknown) => rotomPOST<unknown>(`${HAC}/multas`, body)
  /** Debits the citizen's StarBank account into the treasury. */
  static payMulta = (id: number) => rotomPOST<unknown>(`${HAC}/multas/${id}/pay`, {})
  /** An Agente or higher reminds the sanctioned player; the server allows one an hour. */
  static remindMulta = (id: number) => rotomPOST<unknown>(`${HAC}/multas/${id}/recordatorio`, {})
  static cancelMulta = (id: number, body: { reason?: string } = {}) =>
    rotomPATCH<unknown>(`${HAC}/multas/${id}/cancel`, body)

  static tasas = () => rotomGET<unknown>(`${HAC}/tasas`)
  static createTasa = (body: unknown) => rotomPOST<unknown>(`${HAC}/tasas`, body)
  static updateTasa = (id: number, body: unknown) => rotomPATCH<unknown>(`${HAC}/tasas/${id}`, body)
  static deleteTasa = (id: number) => rotomDELETE<unknown>(`${HAC}/tasas/${id}`)
  /** Wholly derived from the real StarBank ledger — nothing here is a stored figure. */
  static tesoreria = () => rotomGET<unknown>(`${HAC}/tesoreria`)
  /** The Alcalde pays a player out of the Treasury; `requestKey` makes a retried attempt pay once. */
  static createPago = (body: { payeeUuid: string; concept: string; amount: number; requestKey: string }) =>
    rotomPOST<unknown>(`${HAC}/pagos`, body)

  // ── Justicia ───────────────────────────────────────────────────────────────
  static expedientes = (q?: Query) => rotomGET<unknown>(`${JUS}/expedientes${qs(q)}`)
  static expediente = (id: number) => rotomGET<unknown>(`${JUS}/expedientes/${id}`)
  static createExpediente = (body: unknown) => rotomPOST<unknown>(`${JUS}/expedientes`, body)
  static updateExpediente = (id: number, body: unknown) => rotomPATCH<unknown>(`${JUS}/expedientes/${id}`, body)
  static addExpedienteEvento = (id: number, body: unknown) =>
    rotomPOST<unknown>(`${JUS}/expedientes/${id}/eventos`, body)

  static apelaciones = (q?: Query) => rotomGET<unknown>(`${JUS}/apelaciones${qs(q)}`)
  static createApelacion = (body: unknown) => rotomPOST<unknown>(`${JUS}/apelaciones`, body)
  /** `overturned` refunds an already-paid fine out of the treasury. */
  static resolveApelacion = (id: number, body: unknown) => rotomPOST<unknown>(`${JUS}/apelaciones/${id}/resolve`, body)

  // ── Población ──────────────────────────────────────────────────────────────
  static censo = (q?: Query) => rotomGET<unknown>(`${POB}/censo${qs(q)}`)
  static ciudadano = (uuid: string) => rotomGET<unknown>(`${POB}/censo/${uuid}`)
  static oficiales = () => rotomGET<unknown>(`${POB}/oficiales`)
  static grantRole = (uuid: string, body: unknown) => rotomPOST<unknown>(`${POB}/oficiales/${uuid}/roles`, body)
  static revokeRole = (uuid: string, role: string) => rotomDELETE<unknown>(`${POB}/oficiales/${uuid}/roles/${role}`)
  static oficios = () => rotomGET<unknown>(`${POB}/oficios`)
  static giveOficio = (id: string, uuid: string) => rotomPOST<unknown>(`${POB}/oficios/${id}/${uuid}`, {})
  static takeOficio = (id: string, uuid: string) => rotomDELETE<unknown>(`${POB}/oficios/${id}/${uuid}`)
  static retryOficios = () => rotomPOST<unknown>(`${POB}/oficios/reintentar`, {})

  // ── Notas de caso ──────────────────────────────────────────────────────────
  /** Notes on one case, oldest first. Staff read any case; a citizen only their own. */
  static notas = (kind: string, id: number) => rotomGET<unknown>(`/gobierno/notas${qs({ kind, id })}`)
  static addNota = (kind: string, id: number, text: string) =>
    rotomPOST<unknown>(`/gobierno/notas${qs({ kind, id })}`, { text })

  // ── Gobierno (cross-department reads live at the root) ──────────────────────
  static anuncios = (q?: Query) => rotomGET<unknown>(`/gobierno/anuncios${qs(q)}`)
  static createAnuncio = (body: unknown) => rotomPOST<unknown>("/gobierno/anuncios", body)
  static updateAnuncio = (id: number, body: unknown) => rotomPATCH<unknown>(`/gobierno/anuncios/${id}`, body)
  static deleteAnuncio = (id: number) => rotomDELETE<unknown>(`/gobierno/anuncios/${id}`)
  static consultas = () => rotomGET<unknown>("/gobierno/consultas")
  static createConsulta = (body: unknown) => rotomPOST<unknown>("/gobierno/consultas", body)
  static closeConsulta = (id: number) => rotomPOST<unknown>(`/gobierno/consultas/${id}/close`, {})
  static voteConsulta = (id: number, choice: number) => rotomPOST<unknown>(`/gobierno/consultas/${id}/voto`, { choice })
  static normativa = () => rotomGET<unknown>("/gobierno/normativa")
  static createArticulo = (body: unknown) => rotomPOST<unknown>("/gobierno/normativa", body)
  static updateArticulo = (id: number, body: unknown) => rotomPATCH<unknown>(`/gobierno/normativa/${id}`, body)
  static auditoria = (q?: Query) => rotomGET<unknown>(`/gobierno/auditoria${qs(q)}`)

  // ── Eventos ────────────────────────────────────────────────────────────────
  static eventos = (q?: Query) => rotomGET<unknown>(`${EVT}${qs(q)}`)
  static evento = (id: number) => rotomGET<unknown>(`${EVT}/${id}`)
  static createEvento = (body: unknown) => rotomPOST<unknown>(EVT, body)
  static updateEvento = (id: number, body: unknown) => rotomPATCH<unknown>(`${EVT}/${id}`, body)
  static deleteEvento = (id: number) => rotomDELETE<unknown>(`${EVT}/${id}`)

  static obras = (eventoId: number, q?: Query) => rotomGET<unknown>(`${EVT}/${eventoId}/obras${qs(q)}`)
  static createObra = (eventoId: number, body: unknown) => rotomPOST<unknown>(`${EVT}/${eventoId}/obras`, body)
  static updateObra = (obraId: number, body: unknown) => rotomPATCH<unknown>(`${EVT}/obras/${obraId}`, body)
  static deleteObra = (obraId: number) => rotomDELETE<unknown>(`${EVT}/obras/${obraId}`)

  static especies = (eventoId: number, q?: Query) => rotomGET<unknown>(`${EVT}/${eventoId}/especies${qs(q)}`)
  static setEspecies = (eventoId: number, body: unknown) => rotomPOST<unknown>(`${EVT}/${eventoId}/especies`, body)
  static deleteEspecie = (especieId: number) => rotomDELETE<unknown>(`${EVT}/especies/${especieId}`)
  /** A hunt is blind: this only answers once the event has closed. */
  static capturas = (eventoId: number, q?: Query) => rotomGET<unknown>(`${EVT}/${eventoId}/capturas${qs(q)}`)
  /** One vote per player per obra; sending again replaces it. */
  static voteObra = (obraId: number, body: unknown) => rotomPOST<unknown>(`${EVT}/obras/${obraId}/voto`, body)
  /** The caller's own capture for a hunt (the path uuid is ignored by the server). */
  static myCaptura = (eventoId: number, uuid: string) => rotomGET<unknown>(`${EVT}/${eventoId}/captura/${encodeURIComponent(uuid)}`)
  /** One capture per player per hunt; registering again replaces it. */
  static registerCaptura = (eventoId: number, body: unknown) => rotomPOST<unknown>(`${EVT}/${eventoId}/captura`, body)

  // ── Administración ─────────────────────────────────────────────────────────
  static npcSkins = () => rotomGET<unknown>(`${ADM}/npc-skins`)
  static upsertNpcSkin = (body: unknown) => rotomPOST<unknown>(`${ADM}/npc-skins`, body)
  static updateNpcSkin = (skin: string, body: unknown) =>
    rotomPATCH<unknown>(`${ADM}/npc-skins/${encodeURIComponent(skin)}`, body)
  static deleteNpcSkin = (skin: string) => rotomDELETE<unknown>(`${ADM}/npc-skins/${encodeURIComponent(skin)}`)

  static megafonia = (q?: Query) => rotomGET<unknown>(`${ADM}/megafonia${qs(q)}`)
  /** Posts to in-game global chat AND records who said it as whom. */
  static sendMegafonia = (body: unknown) => rotomPOST<unknown>(`${ADM}/megafonia/send`, body)

  static carteles = () => rotomGET<unknown>(`${ADM}/carteles`)
  static createCartel = (body: unknown) => rotomPOST<unknown>(`${ADM}/carteles`, body)
  static updateCartel = (id: number, body: unknown) => rotomPATCH<unknown>(`${ADM}/carteles/${id}`, body)
  static deleteCartel = (id: number) => rotomDELETE<unknown>(`${ADM}/carteles/${id}`)

  // ── Red viaria (administración) · SL3/SL4 ──────────────────────────────────
  // Lectura y escritura con sesión. Las escrituras llevan `expectedRevision`; un 409 `REVISION_CONFLICT` llega
  // como ApiError con el código en `envelope.error`. El operador sale de la sesión, nunca del cuerpo.
  static viariaVias = (q?: Query) => rotomGET<ViariaVia[]>(`${ADM}/viaria/vias${qs(q)}`)
  static viariaCreateVia = (body: ViariaViaWrite) => rotomPOST<ViariaVia>(`${ADM}/viaria/vias`, body)
  static viariaUpdateVia = (id: number, body: Partial<ViariaViaWrite> & { expectedRevision: string }) =>
    rotomPATCH<ViariaVia>(`${ADM}/viaria/vias/${id}`, body)
  static viariaWithdrawVia = (id: number, expectedRevision: string) =>
    rotomDELETE<{ success: boolean }>(`${ADM}/viaria/vias/${id}`, { expectedRevision })

  static viariaActivos = (q?: Query) => rotomGET<ViariaActivo[]>(`${ADM}/viaria/activos${qs(q)}`)
  static viariaCreateActivo = (body: ViariaActivoWrite) => rotomPOST<ViariaActivo>(`${ADM}/viaria/activos`, body)
  static viariaUpdateActivo = (id: number, body: Partial<ViariaActivoWrite> & { expectedRevision: string }) =>
    rotomPATCH<ViariaActivo>(`${ADM}/viaria/activos/${id}`, body)
  static viariaWithdrawActivo = (id: number, expectedRevision: string) =>
    rotomDELETE<{ success: boolean }>(`${ADM}/viaria/activos/${id}`, { expectedRevision })

  static viariaIncidencias = (q?: Query) => rotomGET<ViariaIncidencia[]>(`${ADM}/viaria/incidencias${qs(q)}`)
  static viariaCreateIncidencia = (body: ViariaIncidenciaWrite) => rotomPOST<ViariaIncidencia>(`${ADM}/viaria/incidencias`, body)
  static viariaUpdateIncidencia = (id: number, body: ViariaIncidenciaPatch) =>
    rotomPATCH<ViariaIncidencia>(`${ADM}/viaria/incidencias/${id}`, body)
  static viariaTransitionIncidencia = (id: number, body: { action: ViariaAccionIncidenciaApi; expectedRevision: string }) =>
    rotomPOST<ViariaIncidencia>(`${ADM}/viaria/incidencias/${id}/transiciones`, body)

  static viariaObras = (q?: Query) => rotomGET<ViariaObra[]>(`${ADM}/viaria/obras${qs(q)}`)
  static viariaObra = (id: number) => rotomGET<ViariaObra>(`${ADM}/viaria/obras/${id}`)
  static viariaCreateObra = (body: ViariaObraWrite) => rotomPOST<ViariaObra>(`${ADM}/viaria/obras`, body)
  static viariaTransitionObra = (id: number, body: { action: ViariaAccionObraApi; expectedRevision: string; reason?: string }) =>
    rotomPOST<ViariaObra>(`${ADM}/viaria/obras/${id}/transiciones`, body)
}
