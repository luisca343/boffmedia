"use client"

import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { userMessageFrom } from "@/services/boffAPI"
import { toast } from "../_components/ui"
import type { Captura, CapturasResponse, PagedList } from "../_utils/eventos"
import type {
  Anuncio,
  Apelacion,
  AuditEntry,
  Aviso,
  BitacoraEntry,
  Articulo,
  Buscado,
  Cartel,
  Ciudadano,
  CasoNota,
  Consulta,
  Counters,
  Denuncia,
  Especie,
  Evento,
  Expediente,
  MegafoniaEntry,
  Me,
  Multa,
  Normativa,
  NpcSkin,
  Obra,
  Oficial,
  Pago,
  Paged,
  Parcela,
  ParcelaHistorial,
  Patrulla,
  Servicio,
  Subasta,
  Tesoreria,
  Tramites,
  Zona,
} from "../_types"
import {
  mapPaged,
  normalizeAnuncio,
  normalizeApelacion,
  normalizeAuditEntry,
  normalizeAviso,
  normalizeBitacoraEntry,
  normalizeBuscado,
  normalizeConsulta,
  normalizeDenuncia,
  normalizeEvento,
  normalizeExpediente,
  normalizeMegafoniaEntry,
  normalizeMulta,
  normalizeObra,
  normalizeParcela,
  normalizeParcelaHistorial,
  normalizePatrulla,
  normalizeSubasta,
  toPlayerRef,
} from "../_utils/personRef"

type Query = Record<string, string | number | boolean | undefined | null>

export const gobKeys = {
  // The signed-in citizen's own view (rank, balance, tramites) and the officer case aggregate.
  me: ["gobierno", "me"] as const,
  tramites: ["gobierno", "tramites"] as const,
  /** Prefix of every key useCases reads, so one invalidation refetches the whole aggregate. */
  cases: ["gob", "cases"] as const,
  counters: ["gob", "counters"] as const,
  /** Prefix of the masthead bell's two reads (unread count, newest notices). */
  bell: ["gobierno", "bell"] as const,
  bellUnread: (uuid: string | null) => ["gobierno", "bell", "unread", uuid] as const,
  bellList: (uuid: string | null) => ["gobierno", "bell", "list", uuid] as const,
  zonas: (q?: Query) => ["gob", "zonas", q ?? {}] as const,
  parcelas: (q?: Query) => ["gob", "parcelas", q ?? {}] as const,
  historial: (q?: Query) => ["gob", "historial", q ?? {}] as const,
  parcelaHistorial: (regionId: string) => ["gob", "parcela-historial", regionId] as const,
  /** Under ["gob","parcelas"], so a plot write refetches the one-plot read with the lists. */
  parcela: (regionId: string) => ["gob", "parcelas", "detail", regionId] as const,
  subastas: (q?: Query) => ["gob", "subastas", q ?? {}] as const,
  /** Under ["gob","subastas"], so every auction mutation refetches the detail with the list. */
  subasta: (id: number) => ["gob", "subastas", "detail", id] as const,
  denuncias: (q?: Query) => ["gob", "denuncias", q ?? {}] as const,
  buscados: (q?: Query) => ["gob", "buscados", q ?? {}] as const,
  avisos: (q?: Query) => ["gob", "avisos", q ?? {}] as const,
  patrullas: ["gob", "patrullas"] as const,
  bitacora: (q?: Query) => ["gob", "bitacora", q ?? {}] as const,
  multas: (q?: Query) => ["gob", "multas", q ?? {}] as const,
  tesoreria: ["gob", "tesoreria"] as const,
  expedientes: (q?: Query) => ["gob", "expedientes", q ?? {}] as const,
  expediente: (id: number) => ["gob", "expediente", id] as const,
  apelaciones: (q?: Query) => ["gob", "apelaciones", q ?? {}] as const,
  censo: (q?: Query) => ["gob", "censo", q ?? {}] as const,
  ciudadano: (uuid: string) => ["gob", "ciudadano", uuid] as const,
  oficiales: ["gob", "oficiales"] as const,
  servicio: ["gob", "servicio"] as const,
  anuncios: (q?: Query) => ["gob", "anuncios", q ?? {}] as const,
  /** Consultas depend on who asks (counts, myVote), so the session identity is part of the key. */
  consultas: (uuid: string | null) => ["gob", "consultas", uuid] as const,
  normativa: ["gob", "normativa"] as const,
  auditoria: (q?: Query) => ["gob", "auditoria", q ?? {}] as const,
  eventos: (q?: Query) => ["gob", "eventos", q ?? {}] as const,
  evento: (id: number) => ["gob", "evento", id] as const,
  /** Under ["gob","evento"], so every event mutation refetches them with the event itself. */
  eventoObras: (id: number) => ["gob", "evento", id, "obras"] as const,
  eventoEspecies: (id: number) => ["gob", "evento", id, "especies"] as const,
  eventoCapturas: (id: number) => ["gob", "evento", id, "capturas"] as const,
  eventoMiCaptura: (id: number, uuid: string | null) => ["gob", "evento", id, "captura", uuid] as const,
  npcSkins: ["gob", "npc-skins"] as const,
  megafonia: (q?: Query) => ["gob", "megafonia", q ?? {}] as const,
  carteles: ["gob", "carteles"] as const,
  /** Notes of one case; `["gob","notas"]` is the prefix every mutation invalidates. */
  notas: (kind: string, id: number) => ["gob", "notas", kind, id] as const,
}

// ─── Reads ────────────────────────────────────────────────────────────────────

export const useMeQuery = () =>
  useQuery({ queryKey: gobKeys.me, queryFn: () => GobiernoService.me() as Promise<Me>, staleTime: 30_000 })

export const useTramitesQuery = () =>
  useQuery({
    queryKey: gobKeys.tramites,
    queryFn: () => GobiernoService.tramites() as Promise<Tramites>,
    staleTime: 30_000,
  })

export const useCounters = () =>
  useQuery({
    queryKey: gobKeys.counters,
    queryFn: () => GobiernoService.counters() as Promise<Counters>,
    staleTime: 30_000,
  })

export const useZonas = (q?: Query) =>
  useQuery({ queryKey: gobKeys.zonas(q), queryFn: () => GobiernoService.zonas(q) as Promise<Zona[]> })

export const useParcelas = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.parcelas(q),
    queryFn: () => GobiernoService.parcelas(q).then((d) => mapPaged(d, normalizeParcela)) as Promise<Paged<Parcela>>,
  })

/** One plot, with what the lists leave out: how it was acquired, the embargo reason and its live auction. */
export const useParcela = (regionId: string | null) =>
  useQuery({
    queryKey: gobKeys.parcela(regionId ?? ""),
    queryFn: () => GobiernoService.parcela(regionId as string).then(normalizeParcela) as Promise<Parcela>,
    enabled: Boolean(regionId),
  })

/** The owner changes of one plot, newest first. */
export const useParcelaHistorial = (regionId: string | null) =>
  useQuery({
    queryKey: gobKeys.parcelaHistorial(regionId ?? ""),
    queryFn: () =>
      GobiernoService.parcelaHistorial(regionId as string).then((d) => mapPaged(d, normalizeParcelaHistorial)) as Promise<
        Paged<ParcelaHistorial>
      >,
    enabled: Boolean(regionId),
  })

export const useHistorial = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.historial(q),
    queryFn: () =>
      GobiernoService.historial(q).then((d) => mapPaged(d, normalizeParcelaHistorial)) as Promise<
        Paged<ParcelaHistorial>
      >,
  })

export const useSubastas = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.subastas(q),
    queryFn: () => GobiernoService.subastas(q).then((d) => mapPaged(d, normalizeSubasta)) as Promise<Paged<Subasta>>,
  })

/** One auction with its last 20 bids (the list endpoint carries none). */
export const useSubasta = (id: number | null, enabled = true) =>
  useQuery({
    queryKey: gobKeys.subasta(id ?? 0),
    enabled: enabled && id != null,
    queryFn: () => GobiernoService.subasta(id as number).then(normalizeSubasta) as Promise<Subasta>,
  })

/**
 * Who is on each auction's bid history (last 20 bids), for the auctions that have bids. The list
 * endpoint carries no bids, so «Con pujas tuyas» and the player's position need one detail read per
 * auction with bids; they share the detail cache, so opening one costs nothing more.
 */
export function useSubastaBidders(items: readonly Subasta[]) {
  const withBids = items.filter((s) => s.bids > 0)
  const results = useQueries({
    queries: withBids.map((s) => ({
      queryKey: gobKeys.subasta(s.id),
      queryFn: () => GobiernoService.subasta(s.id).then(normalizeSubasta) as Promise<Subasta>,
      staleTime: 30_000,
    })),
  })
  const bidders = new Map<number, string[]>()
  withBids.forEach((s, i) => {
    const bids = results[i]?.data?.recentBids ?? []
    bidders.set(s.id, bids.map((b) => b.bidder.uuid))
  })
  return { bidders, isLoading: results.some((r) => r.isLoading) }
}

export const useDenuncias = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.denuncias(q),
    queryFn: () => GobiernoService.denuncias(q).then((d) => mapPaged(d, normalizeDenuncia)) as Promise<Paged<Denuncia>>,
  })

export const useBuscados = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.buscados(q),
    queryFn: () => GobiernoService.buscados(q).then((d) => mapPaged(d, normalizeBuscado)) as Promise<Paged<Buscado>>,
  })

/** Sightings (staff read). Filter by `buscadoId` for one order, by `status` for the pending ones. */
export const useAvisos = (q?: Query, enabled = true) =>
  useQuery({
    queryKey: gobKeys.avisos(q),
    queryFn: () => GobiernoService.avisos(q).then((d) => mapPaged(d, normalizeAviso)) as Promise<Paged<Aviso>>,
    enabled,
  })

export const usePatrullas = () =>
  useQuery({
    queryKey: gobKeys.patrullas,
    queryFn: () =>
      GobiernoService.patrullas().then(
        (d) => (Array.isArray(d) ? d.map(normalizePatrulla) : d),
      ) as Promise<Patrulla[]>,
  })

export const useBitacora = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.bitacora(q),
    queryFn: () =>
      GobiernoService.bitacora(q).then(
        (d) => (Array.isArray(d) ? d.map(normalizeBitacoraEntry) : d),
      ) as Promise<BitacoraEntry[]>,
  })

export const useMultas = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.multas(q),
    queryFn: () => GobiernoService.multas(q).then((d) => mapPaged(d, normalizeMulta)) as Promise<Paged<Multa>>,
  })

export const useTesoreria = () =>
  useQuery({ queryKey: gobKeys.tesoreria, queryFn: () => GobiernoService.tesoreria() as Promise<Tesoreria> })

export const useExpedientes = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.expedientes(q),
    queryFn: () =>
      GobiernoService.expedientes(q).then((d) => mapPaged(d, normalizeExpediente)) as Promise<Paged<Expediente>>,
  })

export const useExpediente = (id: number | null) =>
  useQuery({
    queryKey: gobKeys.expediente(id ?? 0),
    queryFn: () => GobiernoService.expediente(id as number).then(normalizeExpediente) as Promise<Expediente>,
    enabled: id != null,
  })

export const useApelaciones = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.apelaciones(q),
    queryFn: () =>
      GobiernoService.apelaciones(q).then((d) => mapPaged(d, normalizeApelacion)) as Promise<Paged<Apelacion>>,
  })

export const useCenso = (q?: Query, opts: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: gobKeys.censo(q),
    queryFn: () => GobiernoService.censo(q) as Promise<Paged<Ciudadano>>,
    enabled: opts.enabled ?? true,
  })

export const useCiudadano = (uuid: string | null) =>
  useQuery({
    queryKey: gobKeys.ciudadano(uuid ?? ""),
    queryFn: () => GobiernoService.ciudadano(uuid as string) as Promise<Ciudadano>,
    enabled: !!uuid,
  })

export const useOficiales = () =>
  useQuery({ queryKey: gobKeys.oficiales, queryFn: () => GobiernoService.oficiales() as Promise<Oficial[]> })

/** Officers on duty: the count for everyone, the roster (with the online dot) only for staff. */
export const useServicio = () =>
  useQuery({
    queryKey: gobKeys.servicio,
    queryFn: () =>
      GobiernoService.servicio().then((d: any) =>
        d && Array.isArray(d.officers) ? { ...d, officers: d.officers.map((o: any) => ({ ...o, officer: toPlayerRef(o.officer) })) } : d,
      ) as Promise<Servicio>,
    staleTime: 30_000,
  })

export const useAnuncios = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.anuncios(q),
    queryFn: () => GobiernoService.anuncios(q).then((d) => mapPaged(d, normalizeAnuncio)) as Promise<Paged<Anuncio>>,
  })

export const useConsultas = (uuid: string | null) =>
  useQuery({
    queryKey: gobKeys.consultas(uuid),
    queryFn: () => GobiernoService.consultas().then((d) => (d as unknown[]).map(normalizeConsulta)) as Promise<Consulta[]>,
  })

export const useNormativa = () =>
  useQuery({ queryKey: gobKeys.normativa, queryFn: () => GobiernoService.normativa() as Promise<Normativa>, staleTime: 60_000 })

export const useAuditoria = (
  q?: Query,
  opts: { refetchInterval?: number | false; enabled?: boolean; keepPrevious?: boolean } = {},
) =>
  useQuery({
    queryKey: gobKeys.auditoria(q),
    queryFn: () =>
      GobiernoService.auditoria(q).then((d) => mapPaged(d, normalizeAuditEntry)) as Promise<Paged<AuditEntry>>,
    refetchInterval: opts.refetchInterval ?? false,
    refetchIntervalInBackground: false,
    enabled: opts.enabled ?? true,
    placeholderData: opts.keepPrevious ? (prev) => prev : undefined,
  })

/** How many ledger rows each department holds (one count read per department), for the Registro chips. */
export function useAuditoriaCounts(deps: readonly string[], base: Query) {
  const results = useQueries({
    queries: deps.map((dep) => {
      const q = { ...base, dep, pageSize: 1 }
      return {
        queryKey: gobKeys.auditoria(q),
        queryFn: () => GobiernoService.auditoria(q) as Promise<Paged<unknown>>,
        staleTime: 30_000,
      }
    }),
  })
  const counts = new Map<string, number>()
  deps.forEach((dep, i) => {
    const total = results[i]?.data?.total
    if (typeof total === "number") counts.set(dep, total)
  })
  return counts
}

export const useEventos = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.eventos(q),
    queryFn: () =>
      GobiernoService.eventos(q).then((d) => (Array.isArray(d) ? d.map(normalizeEvento) : d)) as Promise<Evento[]>,
  })

export const useEvento = (id: number | null) =>
  useQuery({
    queryKey: gobKeys.evento(id ?? 0),
    queryFn: () => GobiernoService.evento(id as number).then(normalizeEvento) as Promise<Evento>,
    enabled: id != null,
  })

/** The obras of a build event, each with its vote averages (public). */
export const useEventoObras = (eventoId: number | null) =>
  useQuery({
    queryKey: gobKeys.eventoObras(eventoId ?? 0),
    enabled: eventoId != null,
    queryFn: () =>
      GobiernoService.obras(eventoId as number, { pageSize: 100 }).then((d) => mapPaged(d, normalizeObra)) as Promise<PagedList<Obra>>,
  })

/** The species table of a hunt (public). */
export const useEventoEspecies = (eventoId: number | null) =>
  useQuery({
    queryKey: gobKeys.eventoEspecies(eventoId ?? 0),
    enabled: eventoId != null,
    queryFn: () => GobiernoService.especies(eventoId as number, { pageSize: 100 }) as Promise<PagedList<Especie>>,
  })

/** A hunt is blind: rows only come once it has closed, counters before. */
export const useEventoCapturas = (eventoId: number | null) =>
  useQuery({
    queryKey: gobKeys.eventoCapturas(eventoId ?? 0),
    enabled: eventoId != null,
    queryFn: () =>
      GobiernoService.capturas(eventoId as number, { pageSize: 50 }).then((d) => {
        const r = d as CapturasResponse
        return r && Array.isArray(r.items) ? { ...r, items: r.items.map((c) => ({ ...c, player: toPlayerRef(c.player) as Captura["player"] })) } : r
      }) as Promise<CapturasResponse>,
  })

/** The caller's own capture for a hunt, or null. Private to them until the hunt closes. */
export const useMiCaptura = (eventoId: number | null, uuid: string | null) =>
  useQuery({
    queryKey: gobKeys.eventoMiCaptura(eventoId ?? 0, uuid),
    enabled: eventoId != null && Boolean(uuid),
    queryFn: () => GobiernoService.myCaptura(eventoId as number, uuid as string).then((c) => (c ?? null) as Captura | null),
  })

export const useNpcSkins = () =>
  useQuery({ queryKey: gobKeys.npcSkins, queryFn: () => GobiernoService.npcSkins() as Promise<NpcSkin[]> })

export const useMegafonia = (q?: Query) =>
  useQuery({
    queryKey: gobKeys.megafonia(q),
    queryFn: () =>
      GobiernoService.megafonia(q).then(
        (d) => (Array.isArray(d) ? d.map(normalizeMegafoniaEntry) : d),
      ) as Promise<MegafoniaEntry[]>,
  })

export const useCarteles = () =>
  useQuery({ queryKey: gobKeys.carteles, queryFn: () => GobiernoService.carteles() as Promise<Cartel[]> })

/** Notes on one case, oldest first. A citizen's read of someone else's case is refused by the server. */
export const useNotas = (kind: string, id: number, enabled = true) =>
  useQuery({
    queryKey: gobKeys.notas(kind, id),
    queryFn: () =>
      GobiernoService.notas(kind, id).then((d) =>
        Array.isArray(d) ? d.map((n) => ({ ...n, author: toPlayerRef(n.author) })) : d,
      ) as Promise<CasoNota[]>,
    enabled,
  })

// ─── Mutations ────────────────────────────────────────────────────────────────

/**
 * Every mutation lands in the audit log, and the money ones move the treasury too — so a
 * successful write always invalidates `auditoria` and `counters`, and the money ones also
 * invalidate `tesoreria`. Invalidating together is what keeps a paid fine from showing as
 * paid on one screen and pending on the next.
 */
/**
 * `scope` says whose screens change, on top of the explicit `keys`:
 *  - "citizen": the caller's own file, so `me` (balance, rank) and `tramites` refetch;
 *  - "officer": the case aggregate and the citizen-side `tramites` (the sanctioned person's
 *    list changes when an officer acts).
 * A money mutation also refetches `me` (the balance) and every Starbank query, so the wallet
 * and the movement history never lag behind a payment or a refund.
 */
type GobScope = "citizen" | "officer"

/**
 * The staff identity is the session's; a uuid naming the actor is never sent. The server still
 * accepts the deprecated fields when they match the session, so stripping them here only
 * removes the chance of a stale client sending a wrong one.
 */
const ACTOR_KEYS = ["issuedBy", "resolvedBy", "capturedBy", "reviewerUuid", "leadUuid", "actorUuid", "createdBy", "reportedBy"]
function withoutActor<T>(body: T): T {
  if (!body || typeof body !== "object") return body
  const copy = { ...(body as Record<string, unknown>) }
  for (const k of ACTOR_KEYS) delete copy[k]
  return copy as T
}

function useGobMutation<TArgs, TData>(
  fn: (args: TArgs) => Promise<unknown>,
  opts: {
    keys: readonly unknown[][]
    money?: boolean
    scope?: GobScope
    success?: (data: TData, args: TArgs) => string
  },
) {
  const qc = useQueryClient()
  const t = useTranslations("gobierno")
  return useMutation({
    mutationFn: (args: TArgs) => fn(args) as Promise<TData>,
    onSuccess: (data, args) => {
      const keys: (readonly unknown[])[] = [...opts.keys, ["gob", "auditoria"], ["gob", "counters"]]
      if (opts.scope === "citizen") keys.push(gobKeys.me, gobKeys.tramites)
      if (opts.scope === "officer") keys.push(gobKeys.cases, gobKeys.tramites)
      if (opts.money) keys.push(["gob", "tesoreria"], gobKeys.me, ["starbank"])
      keys.forEach((key) => qc.invalidateQueries({ queryKey: key }))
      const msg = opts.success?.(data, args)
      if (msg) toast.success(msg)
    },
    onError: (e: unknown) => toast.error(userMessageFrom(e, t("toast.genericError"))),
  })
}

/** The caller's own Minecraft uuid, from the cached `me`. A citizen action without it is refused up front. */
function ownUuid(qc: ReturnType<typeof useQueryClient>): string {
  const uuid = qc.getQueryData<Me>(gobKeys.me)?.uuid
  if (!uuid) throw new Error("no linked Minecraft identity")
  return uuid
}

export const useCreateDenuncia = () => {
  const t = useTranslations("gobierno")
  const qc = useQueryClient()
  return useGobMutation<unknown, Denuncia>(
    // The server wants the reporter's own uuid in the body and checks it against the session;
    // it comes from `me`, never from the screen.
    (b) =>
      GobiernoService.createDenuncia({ ...(b as object), reporterUuid: ownUuid(qc) }).then(normalizeDenuncia),
    {
    keys: [["gob", "denuncias"]],
    scope: "citizen",
    success: (d) => t("toast.denunciaRegistrada", { code: d.code }),
    },
  )
}

export const useResolveDenuncia = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ id: number; resolution: string; status: string }, Denuncia>(
    ({ id, ...b }) => GobiernoService.resolveDenuncia(id, withoutActor(b)).then(normalizeDenuncia),
    { keys: [["gob", "denuncias"]], scope: "officer", success: (d) => t("toast.denunciaResuelta", { code: d.code }) },
  )
}

export const useCreateMulta = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, Multa>((b) => GobiernoService.createMulta(withoutActor(b)).then(normalizeMulta), {
    keys: [["gob", "multas"], ["gob", "denuncias"]],
    scope: "officer",
    success: (m) => t("toast.multaEmitida", { code: m.code }),
  })
}

export const usePayMulta = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<number, Multa>((id) => GobiernoService.payMulta(id).then(normalizeMulta), {
    keys: [["gob", "multas"], ["gob", "apelaciones"]],
    money: true,
    scope: "citizen",
    success: (m) => t("toast.multaPagada", { code: m.code }),
  })
}

// The officer comes from the session on the server; the body carries only the written reason
// (the server refuses fewer than 6 characters). Owner decision Qd11: only an UNPAID fine can be
// voided, so this moves no money; a paid fine is refunded only through an upheld appeal
// (useResolveApelacion). The fine's pending state also shows in Starbank, so that refetches.
export const useCancelMulta = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ id: number; reason: string }, Multa>(
    ({ id, reason }) => GobiernoService.cancelMulta(id, { reason }).then(normalizeMulta),
    { keys: [["gob", "multas"], ["starbank"]], scope: "officer", success: (m) => t("toast.multaAnulada", { code: m.code }) },
  )
}

export const useCreateBuscado = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, Buscado>((b) => GobiernoService.createBuscado(withoutActor(b)).then(normalizeBuscado), {
    keys: [["gob", "buscados"], ["gob", "denuncias"]],
    scope: "officer",
    success: (b) => t("toast.buscadoAnadido", { username: b.player.username }),
  })
}

/**
 * Confirms a capture. The bounty goes Treasury -> payee once; the server refuses when the Treasury
 * holds less than the bounty. `payee` is the citizen behind an aviso (`avisoId`), the capturing
 * officer, or nobody. No success toast: the dialog confirms with its own flash line (no undo, Q7).
 */
export const useCaptureBuscado = () =>
  useGobMutation<{ id: number; payee: "aviso" | "oficial" | "nadie"; avisoId?: number }, Buscado>(
    ({ id, ...b }) => GobiernoService.captureBuscado(id, withoutActor(b)).then(normalizeBuscado),
    {
      keys: [["gob", "buscados"], ["gob", "avisos"]],
      money: true,
      scope: "officer",
    },
  )

/** An Inspector or higher withdraws an order with a written reason. No money moves. */
export const useWithdrawBuscado = () =>
  useGobMutation<{ id: number; reason: string }, Buscado>(
    ({ id, reason }) => GobiernoService.updateBuscado(id, { status: "withdrawn", reason }).then(normalizeBuscado),
    { keys: [["gob", "buscados"], ["gob", "avisos"]], scope: "officer" },
  )

/** A citizen reports a sighting of a wanted person. The server refuses it on their own or a closed order. */
export const useCreateAviso = () =>
  useGobMutation<{ id: number; place: string; text: string }, Aviso>(
    ({ id, ...b }) => GobiernoService.createAviso(id, b).then(normalizeAviso),
    { keys: [["gob", "buscados"], ["gob", "avisos"]], scope: "citizen" },
  )

/** An Agente or higher confirms or discards a pending sighting. Confirming updates the order's last-seen place. */
export const useResolveAviso = () =>
  useGobMutation<{ id: number; action: "confirm" | "discard"; note?: string }, Aviso>(
    ({ id, ...b }) => GobiernoService.resolveAviso(id, b).then(normalizeAviso),
    { keys: [["gob", "buscados"], ["gob", "avisos"]], scope: "officer" },
  )

/** An Inspector convokes an auction on a vacant or seized plot. No money moves; the dialog confirms with its own flash. */
export const useCreateSubasta = () =>
  useGobMutation<unknown, Subasta>((b) => GobiernoService.createSubasta(withoutActor(b)).then(normalizeSubasta), {
    keys: [["gob", "subastas"], ["gob", "parcelas"]],
    scope: "officer",
  })

/**
 * A citizen bids. The server checks the minimum, the closing time and that the balance covers it
 * right now, and holds nothing: the money moves only when the auction closes. `scope: "citizen"`
 * refetches `me` so the balance in the next dialog is current. The caller's flash is the confirmation.
 */
export const usePuja = () =>
  useGobMutation<{ id: number; uuid: string; amount: number }, Subasta>(
    ({ id, ...b }) => GobiernoService.puja(id, b).then(normalizeSubasta),
    { keys: [["gob", "subastas"]], scope: "citizen" },
  )

/**
 * «Cerrar ahora y cobrar»: the server pings the game first (503 «El juego no responde» leaves the
 * auction live), then settles. This is the only path that charges, and it is the server's.
 */
export const useCloseSubasta = () =>
  useGobMutation<number, Subasta>((id) => GobiernoService.closeSubasta(id).then(normalizeSubasta), {
    keys: [["gob", "subastas"], ["gob", "parcelas"]],
    money: true,
    scope: "officer",
  })

/** Extend a live auction by 1, 3 or 7 days, or cancel it with a written reason. Nobody is charged by either. */
export const useUpdateSubasta = () =>
  useGobMutation<{ id: number; extendDays: number } | { id: number; cancelReason: string }, Subasta>(
    (args) =>
      GobiernoService.updateSubasta(args.id, "extendDays" in args ? { extendDays: args.extendDays } : { status: "cancelled", cancelReason: args.cancelReason }).then(
        normalizeSubasta,
      ),
    { keys: [["gob", "subastas"], ["gob", "parcelas"]], scope: "officer" },
  )

export const useResolveApelacion = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ id: number; outcome: "upheld" | "overturned"; decision: string }, Apelacion>(
    ({ id, ...b }) => GobiernoService.resolveApelacion(id, withoutActor(b)).then(normalizeApelacion),
    {
      keys: [["gob", "apelaciones"], ["gob", "multas"]],
      money: true,
      scope: "officer",
      success: (a) =>
        a.status === "overturned"
          ? t("toast.apelacionEstimada", { code: a.code })
          : t("toast.apelacionDesestimada", { code: a.code }),
    },
  )
}

export const useCreateExpediente = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, Expediente>((b) => GobiernoService.createExpediente(withoutActor(b)).then(normalizeExpediente), {
    keys: [["gob", "expedientes"]],
    scope: "officer",
    success: (e) => t("toast.expedienteAbierto", { code: e.code }),
  })
}

export const useAddExpedienteEvento = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ id: number; kind: string; text: string; ref?: string }, unknown>(
    ({ id, ...b }) => GobiernoService.addExpedienteEvento(id, withoutActor(b)),
    { keys: [["gob", "expedientes"], ["gob", "expediente"]], scope: "officer", success: () => t("toast.notaAdded") },
  )
}

// New in the Boletín: no success toast. The screens confirm with their own flash line (no undo, Q7).

/** A citizen appeals one of their own fines. The server checks the fine is theirs and the window is open. */
export const useCreateApelacion = () => {
  const qc = useQueryClient()
  return useGobMutation<{ multaId: number; grounds: string }, Apelacion>(
    (b) => GobiernoService.createApelacion({ ...b, playerUuid: ownUuid(qc) }).then(normalizeApelacion),
    { keys: [["gob", "apelaciones"], ["gob", "multas"]], scope: "citizen" },
  )
}

/** An Agente or higher takes a pending report into review. */
export const useReviewDenuncia = () =>
  useGobMutation<number, Denuncia>(
    (id) => GobiernoService.updateDenuncia(id, { status: "reviewing" }).then(normalizeDenuncia),
    { keys: [["gob", "denuncias"]], scope: "officer" },
  )

/** An Inspector or higher closes an expediente with a written conclusion. */
export const useCloseExpediente = () =>
  useGobMutation<{ id: number; conclusion: string }, Expediente>(
    // Close first: the rank check lives there, so an Agente is refused before any note is written.
    async ({ id, conclusion }) => {
      const closed = await GobiernoService.updateExpediente(id, { status: "closed" })
      await GobiernoService.addExpedienteEvento(id, { kind: "cierre", text: conclusion })
      return normalizeExpediente(closed)
    },
    { keys: [["gob", "expedientes"], ["gob", "expediente"]], scope: "officer" },
  )

export const useCreateZona = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, Zona>((b) => GobiernoService.createZona(b), {
    keys: [["gob", "zonas"], ["gob", "parcelas"]],
    success: (z) => t("toast.zonaCreada", { name: z.name }),
  })
}

export const useUpdateZona = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ id: number; [k: string]: unknown }, Zona>(({ id, ...b }) => GobiernoService.updateZona(id, b), {
    keys: [["gob", "zonas"], ["gob", "parcelas"]],
    success: (z) => t("toast.zonaActualizada", { name: z.name }),
  })
}

export const useUpdateParcela = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ regionId: string; [k: string]: unknown }, Parcela>(
    ({ regionId, ...b }) => GobiernoService.updateParcela(regionId, b).then(normalizeParcela),
    { keys: [["gob", "parcelas"], ["gob", "zonas"]], success: () => t("toast.parcelaActualizada") },
  )
}

export type TitularAction = "reassign" | "free" | "seize"

/** Reassign, free or seize a plot. The server sets the game owner first and answers 503 (nothing recorded) when the game is down. */
export const useChangeTitular = () =>
  useGobMutation<{ regionId: string; action: TitularAction; ownerUuid?: string; reason?: string }, Parcela>(
    ({ regionId, ...b }) => GobiernoService.changeTitular(regionId, b).then(normalizeParcela),
    { keys: [["gob", "parcelas"], ["gob", "parcela-historial"], ["gob", "historial"], ["gob", "zonas"]] },
  )

export const useAddBitacora = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, BitacoraEntry>((b) => GobiernoService.addBitacora(b).then(normalizeBitacoraEntry), {
    keys: [["gob", "bitacora"], ["gob", "patrullas"]],
    success: () => t("toast.bitacoraAnadida"),
  })
}

export const useCreatePatrulla = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, Patrulla>((b) => GobiernoService.createPatrulla(b).then(normalizePatrulla), {
    keys: [["gob", "patrullas"]],
    success: (p) => t("toast.turnoCreado", { label: p.label }),
  })
}

export const useUpdatePatrulla = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ id: number; [k: string]: unknown }, Patrulla>(
    ({ id, ...b }) => GobiernoService.updatePatrulla(id, b).then(normalizePatrulla),
    { keys: [["gob", "patrullas"]], success: (p) => t("toast.turnoActualizado", { label: p.label }) },
  )
}

export const useCreateAnuncio = () =>
  useGobMutation<unknown, Anuncio>((b) => GobiernoService.createAnuncio(b).then(normalizeAnuncio), { keys: [["gob", "anuncios"]] })

/** Edit, pin or unpin: the same PATCH. The screen confirms with its own flash line (no undo, Q7). */
export const useUpdateAnuncio = () =>
  useGobMutation<{ id: number; [k: string]: unknown }, Anuncio>(({ id, ...b }) => GobiernoService.updateAnuncio(id, b).then(normalizeAnuncio), {
    keys: [["gob", "anuncios"]],
  })

export const useCreateConsulta = () =>
  useGobMutation<unknown, Consulta>((b) => GobiernoService.createConsulta(b).then(normalizeConsulta), { keys: [["gob", "consultas"]] })

export const useCloseConsulta = () =>
  useGobMutation<number, Consulta>((id) => GobiernoService.closeConsulta(id).then(normalizeConsulta), { keys: [["gob", "consultas"]] })

export const useVoteConsulta = () =>
  useGobMutation<{ id: number; choice: number }, Consulta>(({ id, choice }) => GobiernoService.voteConsulta(id, choice).then(normalizeConsulta), {
    keys: [["gob", "consultas"]],
  })

export const useCreateArticulo = () =>
  useGobMutation<unknown, Articulo>((b) => GobiernoService.createArticulo(b) as Promise<Articulo>, { keys: [["gob", "normativa"]] })

export const useUpdateArticulo = () =>
  useGobMutation<{ id: number; name?: string; text?: string; sanction?: string | null }, Articulo>(
    ({ id, ...b }) => GobiernoService.updateArticulo(id, b) as Promise<Articulo>,
    { keys: [["gob", "normativa"]] },
  )

export const useDeleteAnuncio = () => useGobMutation<number, unknown>((id) => GobiernoService.deleteAnuncio(id), { keys: [["gob", "anuncios"]] })

export const useCreateEvento = () =>
  useGobMutation<unknown, Evento>((b) => GobiernoService.createEvento(b).then(normalizeEvento), { keys: [["gob", "eventos"]] })

/** Open a status, edit weights, open or close the rating window, close the event: all one PATCH. */
export const useUpdateEvento = () =>
  useGobMutation<{ id: number; [k: string]: unknown }, Evento>(({ id, ...b }) => GobiernoService.updateEvento(id, b).then(normalizeEvento), {
    keys: [["gob", "eventos"], ["gob", "evento"]],
  })

/** Register an obra in a construcción event (Alcalde). */
export const useCreateObra = () =>
  useGobMutation<{ eventoId: number; town: string; buildName: string; description?: string }, Obra>(
    ({ eventoId, ...b }) => GobiernoService.createObra(eventoId, b).then(normalizeObra),
    { keys: [["gob", "evento"]] },
  )

/** Thrown by useSaveEspecies when some steps went through before one failed. */
export class PartialSaveError extends Error {}

/**
 * Apply a hunt's species edit: remove the ticked rows, then add the new ones (one POST each; the
 * server has no bulk route). A failure midway keeps what was already done, so the lists refresh
 * either way, and it throws PartialSaveError so the dialog does not offer a retry on stale rows.
 */
export const useSaveEspecies = () => {
  const qc = useQueryClient()
  return useGobMutation<{ eventoId: number; remove: number[]; add: Array<{ name: string; rarity: string; rarityPts: number }> }, unknown>(
    async ({ eventoId, remove, add }) => {
      let done = 0
      try {
        for (const id of remove) {
          await GobiernoService.deleteEspecie(id)
          done++
        }
        for (const s of add) {
          await GobiernoService.setEspecies(eventoId, s)
          done++
        }
      } catch (e) {
        throw done > 0 ? new PartialSaveError("partial species save") : e
      } finally {
        void qc.invalidateQueries({ queryKey: ["gob", "evento"] })
      }
    },
    { keys: [["gob", "evento"]] },
  )
}

/** A citizen's vote on an obra (one per player, replaced when sent again). The server refuses the player's own town. */
export const useVoteObra = () => {
  const qc = useQueryClient()
  return useGobMutation<{ obraId: number; diseno: number; ambicion: number; fidelidad: number }, Obra>(
    ({ obraId, ...scores }) => GobiernoService.voteObra(obraId, { ...scores, voterUuid: ownUuid(qc) }).then(normalizeObra),
    { keys: [["gob", "evento"]] },
  )
}

/** A citizen's capture in a live hunt. It replaces their previous one; the score is the server's. */
export const useRegisterCaptura = () => {
  const qc = useQueryClient()
  return useGobMutation<{ eventoId: number; species: string; level: number; ivsTotal: number; shiny: boolean; size?: number }, Captura>(
    ({ eventoId, ...c }) => GobiernoService.registerCaptura(eventoId, { ...c, uuid: ownUuid(qc) }) as Promise<Captura>,
    { keys: [["gob", "evento"]] },
  )
}

export const useGrantRole = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ uuid: string; role: string }, unknown>(({ uuid, role }) => GobiernoService.grantRole(uuid, { role }), {
    keys: [["gob", "oficiales"]],
    success: () => t("toast.nombramientoRegistrado"),
  })
}

export const useRevokeRole = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ uuid: string; role: string }, unknown>(
    ({ uuid, role }) => GobiernoService.revokeRole(uuid, role),
    { keys: [["gob", "oficiales"]], success: () => t("toast.ceseRegistrado") },
  )
}

/**
 * Appoint, change a rank or remove a badge: the existing role routes, in order. Grant first, then
 * revoke what the person no longer holds, so a refusal on the revoke never leaves them without a post.
 * No toast: the caller flashes the one result line. The roster, the census «Con cargo» list and the
 * duty roster (removing a badge puts the officer off duty) all refetch.
 */
export const useSetOfficerRoles = () => {
  const qc = useQueryClient()
  const keys = [["gob", "oficiales"], ["gob", "censo"], ["gob", "servicio"]]
  return useGobMutation<{ uuid: string; grant?: string; revoke?: readonly string[] }, unknown>(
    async ({ uuid, grant, revoke }) => {
      try {
        if (grant) await GobiernoService.grantRole(uuid, { role: grant })
        for (const role of revoke ?? []) await GobiernoService.revokeRole(uuid, role)
        return null
      } catch (e) {
        // Several calls, none atomic: some may have landed, so the lists refetch even on failure.
        keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }))
        throw e
      }
    },
    { keys },
  )
}

/** Enter or leave duty. The server writes the bitácora line; nothing else changes. */
export const useSetServicio = () =>
  useGobMutation<boolean, Servicio>((on) => GobiernoService.setServicio(on).then((d) => d as Servicio), {
    keys: [["gob", "servicio"], ["gob", "bitacora"]],
  })

export const useUpsertNpcSkin = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, NpcSkin>((b) => GobiernoService.upsertNpcSkin(b), {
    keys: [["gob", "npc-skins"]],
    success: (s) => t("toast.skinGuardada", { skin: s.skin }),
  })
}

export const useSendMegafonia = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<{ speaker: string; text: string; byUuid: string }, unknown>((b) => GobiernoService.sendMegafonia(b), {
    keys: [["gob", "megafonia"]],
    success: () => t("toast.mensajeEmitido"),
  })
}

export const useCreateCartel = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<unknown, Cartel>((b) => GobiernoService.createCartel(b), {
    keys: [["gob", "carteles"]],
    success: (c) => t("toast.cartelGuardado", { name: c.name }),
  })
}

export const useDeleteCartel = () => {
  const t = useTranslations("gobierno")
  return useGobMutation<number, unknown>((id) => GobiernoService.deleteCartel(id), {
    keys: [["gob", "carteles"]],
    success: () => t("toast.cartelEliminado"),
  })
}

/**
 * A note on a case: the citizen's «Añadir información» (own open report, 10+ characters) or an
 * officer's «Añadir diligencia» (6+). The server decides which from the session; the web only
 * offers the one the caller may use. A diligencia also lands in the audit log, so `auditoria` refetches.
 */
export const useAddNota = () =>
  useGobMutation<{ kind: string; id: number; text: string }, CasoNota>(
    ({ kind, id, text }) => GobiernoService.addNota(kind, id, text).then((n) => n as CasoNota),
    { keys: [["gob", "notas"]], scope: "citizen" },
  )

/** The reporter withdraws their own pending or in-review report (no undo, Q7). */
export const useWithdrawDenuncia = () =>
  useGobMutation<number, Denuncia>((id) => GobiernoService.withdrawDenuncia(id).then(normalizeDenuncia), {
    keys: [["gob", "denuncias"], ["gob", "notas"]],
    scope: "citizen",
  })

/**
 * The Alcalde pays a player out of the Treasury. One `requestKey` per attempt, chosen by the caller
 * when the dialog opens and reused on retry, so a repeat after a lost answer pays once. Money:
 * Treasury, `me` and Starbank refetch.
 */
export const useCreatePago = () =>
  useGobMutation<{ payeeUuid: string; concept: string; amount: number; requestKey: string }, Pago>(
    (b) => GobiernoService.createPago(b).then((p) => ({ ...(p as Pago), payee: toPlayerRef((p as Pago).payee) })),
    { keys: [["gob", "multas"]], money: true },
  )

/** An Agente or higher reminds a player of an unpaid fine; refused inside the hour by the server. */
export const useRemindMulta = () =>
  useGobMutation<number, Multa>((id) => GobiernoService.remindMulta(id).then(normalizeMulta), {
    keys: [["gob", "multas"]],
    scope: "officer",
  })
