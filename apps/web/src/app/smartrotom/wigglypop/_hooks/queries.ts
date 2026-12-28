"use client"

import { useMemo } from "react"
import { create } from "zustand"
import { useTranslations } from "next-intl"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { usePokemonStore } from "@/stores/pokemonStore"
import { WigglypopService, type ListingQuery } from "@/services/api/smartrotom/wigglypopService"
import { rotomGETOrThrow, userMessageFrom } from "@/services/boffAPI"
import type { Pokemon } from "@/types/Pokemon"
import type {
  WpBid,
  WpConfig,
  WpIncident,
  WpIncidentReason,
  WpIncidentResolution,
  WpListing,
  WpMon,
  WpMyBid,
  WpOffer,
  WpOrder,
  WpPuesto,
  WpPuestoRow,
  WpPuestoTab,
  WpRarity,
  WpReview,
  WpSavedSearch,
  WpSeller,
  WpTrade,
  WpTradeOffer,
  WpTradeResolution,
} from "../_types/market.types"
import { ivPct } from "../_utils/rarity"
import { toast } from "../_components/ui"

/** The SmartRotom uuid every Wigglypop endpoint is keyed by. `null` until signed in. */
export function useWpUuid(): string | null {
  return useRotomUuid()
}

export const wpKeys = {
  listings: (q: ListingQuery) => ["wigglypop", "listings", q] as const,
  listing: (id: number) => ["wigglypop", "listing", id] as const,
  bids: (id: number) => ["wigglypop", "bids", id] as const,
  priceHistory: (dex: number) => ["wigglypop", "price-history", dex] as const,
  watchlist: (uuid: string) => ["wigglypop", "watchlist", uuid] as const,
  orders: (uuid: string) => ["wigglypop", "orders", uuid] as const,
  order: (id: number) => ["wigglypop", "order", id] as const,
  config: ["wigglypop", "config"] as const,
  savedSearches: (uuid: string) => ["wigglypop", "saved-searches", uuid] as const,
  offers: (uuid: string) => ["wigglypop", "offers", uuid] as const,
  userOffers: (uuid: string) => ["wigglypop", "user-offers", uuid] as const,
  userBids: (uuid: string) => ["wigglypop", "user-bids", uuid] as const,
  trades: (uuid: string) => ["wigglypop", "trades", uuid] as const,
  userTrades: (uuid: string) => ["wigglypop", "user-trades", uuid] as const,
  trade: (id: number) => ["wigglypop", "trade", id] as const,
  seller: (uuid: string) => ["wigglypop", "seller", uuid] as const,
  balance: (uuid: string) => ["wigglypop", "balance", uuid] as const,
  puesto: (uuid: string, tab: WpPuestoTab, page: number) =>
    ["wigglypop", "puesto", uuid, tab, page] as const,
}

// ── server → view-model ───────────────────────────────────────────────────────
// Mapped in exactly ONE place. Components never touch a server entity.

/**
 * Fallback for a snapshot with no `type1` (rows listed before the types column was
 * backfilled, or a species the backfill could not resolve): look the types up on the
 * species' form in the Pokédex store, which is real data we already fetch. Never
 * guessed; a species we have not loaded yet yields `[]` and the card simply shows no
 * type pills.
 */
function typesOf(dex: number, form: string | null, byDex: Record<number, Pokemon>): string[] {
  const species = byDex[dex]
  if (!species?.forms?.length) return []
  const f =
    species.forms.find((x) => x.name?.toLowerCase() === (form ?? "").toLowerCase()) ??
    species.forms[0]
  return (f?.types ?? []).map((t) => t.toLowerCase())
}

function toMon(raw: any, byDex: Record<number, Pokemon>): WpMon {
  const ivs: number[] = Array.isArray(raw.ivs) ? raw.ivs : []
  // The server snapshot is the source of truth; typesOf only fills the gap while NULL.
  const type1: string | null = raw.type1 ? String(raw.type1).toLowerCase() : null
  const type2: string | null = raw.type2 ? String(raw.type2).toLowerCase() : null
  return {
    pokemonKey: raw.pokemonKey,
    dex: raw.dex,
    species: raw.species,
    name: raw.name || raw.species,
    form: raw.form ?? undefined,
    palette: raw.palette ?? undefined,
    level: raw.level,
    nature: raw.nature ?? "—",
    ability: raw.ability ?? "—",
    gender: (raw.gender ?? "genderless") as WpMon["gender"],
    heldItem: raw.heldItem,
    ball: raw.ball ?? undefined,
    ot: raw.ot ?? undefined,
    caughtIn: raw.caughtIn ?? undefined,
    shiny: !!raw.shiny,
    legendary: !!raw.legendary,
    type1,
    type2,
    types: type1
      ? type2
        ? [type1, type2]
        : [type1]
      : typesOf(raw.dex, raw.form ?? null, byDex),
    ivs,
    evs: Array.isArray(raw.evs) ? raw.evs : [],
    stats: Array.isArray(raw.stats) ? raw.stats : [],
    moves: Array.isArray(raw.moves) ? raw.moves.filter(Boolean) : [],
    rarity: raw.rarity,
    ivPct: ivPct(ivs),
    value: raw.value,
  }
}

function toSeller(raw: any): WpSeller {
  return {
    uuid: raw?.uuid ?? "",
    username: raw?.username ?? "Entrenador",
    rating: raw?.rating ?? null,
    reviews: raw?.reviews ?? 0,
    sales: raw?.sales ?? 0,
    joinedAt: raw?.joinedAt,
  }
}

const RARITY_RANK: Record<WpRarity, number> = { comun: 0, raro: 1, epico: 2, legendario: 3 }

/** The highest tier among the members (a Lote reads as its best Pokémon); común when there are none. */
function bestRarity(mons: WpMon[]): WpRarity {
  return mons.reduce<WpRarity>((best, m) => (RARITY_RANK[m.rarity] > RARITY_RANK[best] ? m.rarity : best), "comun")
}

function toListing(raw: any, byDex: Record<number, Pokemon>): WpListing {
  const mons: WpMon[] = (raw.mons ?? []).map((m: any) => toMon(m, byDex))
  return {
    id: raw.id,
    code: raw.code,
    kind: raw.kind,
    format: raw.format,
    status: raw.status,
    title: raw.title,
    note: raw.note ?? undefined,
    price: raw.price,
    value: raw.value,
    // A bundle's rarity is the rarity of its best Pokémon; an item listing has none,
    // so it falls back to común rather than crashing the rarity maps.
    rarity: bestRarity(mons),
    seller: toSeller(raw.seller),
    escrow: !!raw.escrow,
    views: raw.views ?? 0,
    watchers: raw.watchers ?? 0,
    createdAt: raw.createdAt,
    mons,
    items: (raw.items ?? []).map((i: any) => ({
      itemId: i.itemId,
      name: i.itemName,
      category: i.category ?? "Objetos",
      qty: i.qty,
      unitPrice: i.unitPrice,
    })),
    currentBid: raw.currentBid || undefined,
    bids: raw.bids ?? 0,
    minIncrement: raw.minIncrement || undefined,
    buyNow: raw.buyNow ?? null,
    endsAt: raw.endsAt ?? undefined,
    offers: raw.offers ?? 0,
    wants: raw.wants ?? undefined,
    tradePlus: !!raw.tradePlus,
  }
}

function toIncident(raw: any): WpIncident | null {
  if (!raw) return null
  return {
    reason: raw.reason,
    text: raw.text ?? "",
    openedBy: raw.openedBy,
    openedAt: raw.openedAt,
    resolution: raw.resolution ?? null,
    resolvedBy: raw.resolvedBy ?? null,
    resolvedAt: raw.resolvedAt ?? null,
  }
}

export function toOrder(raw: any, byDex: Record<number, Pokemon>): WpOrder {
  return {
    id: raw.id,
    code: raw.code,
    status: raw.status,
    subtotal: raw.subtotal,
    fee: raw.fee,
    total: raw.total,
    createdAt: raw.createdAt,
    buyer: toSeller(raw.buyer),
    incident: toIncident(raw.incident),
    reviewedSellers: Array.isArray(raw.reviewedSellers) ? raw.reviewedSellers.map(String) : [],
    lines: (raw.lines ?? []).map((l: any) => ({
      id: l.id,
      listingId: l.listingId,
      kind: l.kind,
      title: l.listing?.title ?? l.title ?? "Artículo",
      qty: l.qty,
      unitPrice: l.unitPrice,
      lineTotal: l.lineTotal,
      deliveryStatus: l.deliveryStatus,
      seller: toSeller(l.seller ?? l.listing?.seller),
      mons: (l.listing?.mons ?? []).map((m: any) => toMon(m, byDex)),
      items: (l.listing?.items ?? []).map((i: any) => ({
        itemId: i.itemId,
        name: i.itemName,
        category: i.category ?? "Objetos",
        qty: i.qty,
        unitPrice: i.unitPrice,
      })),
    })),
  }
}

/** The species index every mapper needs. Fetched once by the layout. */
function useSpeciesByDex(): Record<number, Pokemon> {
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  return useMemo(() => {
    const byDex: Record<number, Pokemon> = {}
    for (const p of allPokemon) byDex[p.dex] = p
    return byDex
  }, [allPokemon])
}

// ── reads ────────────────────────────────────────────────────────────────────

/**
 * `q` is the URL filter object (`useMarketUrl().query`): every filter is applied server-side.
 * `fresh` (the Cesta reading its lines by `ids`) always refetches on mount: availability is
 * the whole point, a cached «activo» would be a lie. `enabled: false` skips the read.
 */
export function useListings(q: ListingQuery, opts: { enabled?: boolean; fresh?: boolean } = {}) {
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.listings(q),
    queryFn: () => WigglypopService.getListings<any>(q),
    // A filter change keeps the old grid on screen until the new one lands: no flash of skeleton.
    placeholderData: opts.fresh ? undefined : keepPreviousData,
    ...(opts.fresh ? { staleTime: 0, refetchOnMount: "always" as const, refetchOnWindowFocus: true } : {}),
    enabled: opts.enabled ?? true,
    select: (data): { total: number; items: WpListing[] } => ({
      total: data.total as number,
      items: (data.items ?? []).map((l: any) => toListing(l, byDex)),
    }),
  })
}

export function useListing(id: number | null) {
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.listing(id ?? 0),
    queryFn: () => WigglypopService.getListing<any>(id!),
    select: (raw) => toListing(raw, byDex),
    enabled: id !== null,
    // The GET counts a view: one per panel open, never per tab focus.
    refetchOnWindowFocus: false,
  })
}

/** The server's own constants (fee rate, good-price band, incident text limits). Never changes in a session. */
export function useConfig() {
  return useQuery({
    queryKey: wpKeys.config,
    queryFn: () => WigglypopService.getConfig<any>(),
    select: (raw): WpConfig => ({
      feeRate: Number(raw.feeRate),
      goodPricePct: Number(raw.goodPricePct),
      incidentTextMin: Number(raw.incidentTextMin),
      incidentTextMax: Number(raw.incidentTextMax),
      offerTtlHours: Number(raw.offerTtlHours) > 0 ? Number(raw.offerTtlHours) : 48,
      savedSearchMax: Number(raw.savedSearchMax) > 0 ? Number(raw.savedSearchMax) : 10,
      lotFormats: Array.isArray(raw.lotFormats) ? raw.lotFormats : [],
      lotMax: Number(raw.lotMax) > 0 ? Number(raw.lotMax) : 1,
      custody: raw.custody === "auto" ? "auto" : "mano",
      alertsActive: raw.alertsActive === true,
    }),
    staleTime: Infinity,
  })
}

/**
 * One order by id: for a deal opened from a notification link that is not in the
 * player's own list (an admin resolving someone else's incident). 404 for anyone who
 * is not the buyer, a line seller or a WINGULL2_ADMIN.
 */
export function useOrder(id: number | null) {
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.order(id ?? 0),
    queryFn: () => WigglypopService.getOrder<any>(id!),
    select: (raw): WpOrder => toOrder(raw, byDex),
    enabled: id !== null,
    retry: false,
  })
}

export function useBids(listingId: number | null) {
  return useQuery({
    queryKey: wpKeys.bids(listingId ?? 0),
    queryFn: () => WigglypopService.getBids<any[]>(listingId!),
    select: (rows): WpBid[] =>
      rows.map((b) => ({
        id: b.id,
        bidderUuid: b.bidder?.uuid ?? "",
        bidderName: b.bidder?.username ?? "Entrenador",
        amount: b.amount,
        createdAt: b.createdAt,
      })),
    enabled: listingId !== null,
  })
}

/** Derived from real completed sales. `[]` until a species has genuinely sold twice. */
export function usePriceHistory(dex: number | null) {
  return useQuery({
    queryKey: wpKeys.priceHistory(dex ?? 0),
    queryFn: () => WigglypopService.getPriceHistory<number[]>(dex!),
    enabled: dex !== null,
    staleTime: 5 * 60_000,
  })
}

export function useWatchlist() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.watchlist(uuid ?? ""),
    queryFn: () => WigglypopService.getWatchlist<any>(uuid!),
    select: (data) => (data.items ?? []).map((l: any) => toListing(l, byDex)) as WpListing[],
    enabled: Boolean(uuid),
  })
}

/** The ids of the saved listings: a cheap read of the same cache the Guardados list uses. */
const watchedIds = (data: any): number[] => (data?.items ?? []).map((l: any) => l.id as number)

export function useWatchedIds(): number[] {
  const uuid = useWpUuid()
  const { data } = useQuery({
    queryKey: wpKeys.watchlist(uuid ?? ""),
    queryFn: () => WigglypopService.getWatchlist<any>(uuid!),
    select: watchedIds,
    enabled: Boolean(uuid),
  })
  return data ?? EMPTY_IDS
}
const EMPTY_IDS: number[] = []

/**
 * What the player has just toggled and the server has not confirmed yet: the heart flips
 * at once from here and the entry is dropped when the refetch lands (or the call fails,
 * which is the rollback).
 */
export const useWatchPending = create<{
  pending: Record<number, boolean>
  set: (id: number, watching: boolean) => void
  clear: (id: number) => void
}>((set) => ({
  pending: {},
  set: (id, watching) => set((s) => ({ pending: { ...s.pending, [id]: watching } })),
  clear: (id) =>
    set((s) => {
      const { [id]: _drop, ...rest } = s.pending
      return { pending: rest }
    }),
}))

/** Is this listing saved, counting a toggle still in flight. */
export function useIsWatched(id: number): boolean {
  const ids = useWatchedIds()
  const pending = useWatchPending((s) => s.pending[id])
  return pending ?? ids.includes(id)
}

export function useOrders() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.orders(uuid ?? ""),
    queryFn: () => WigglypopService.getOrders<any[]>(uuid!),
    select: (rows): WpOrder[] => rows.map((o) => toOrder(o, byDex)),
    enabled: Boolean(uuid),
  })
}

function toOffer(o: any, byDex: Record<number, Pokemon>): WpOffer {
  const listing: WpListing | null = o.listing && o.listing.id ? toListing(o.listing, byDex) : null
  return {
    id: o.id,
    listingId: o.listingId,
    listingTitle: o.listing?.title ?? "Anuncio",
    buyerUuid: o.buyer?.uuid ?? "",
    buyerName: o.buyer?.username ?? "Entrenador",
    sellerUuid: o.listing?.seller?.uuid ?? o.seller?.uuid ?? "",
    sellerName: o.listing?.seller?.username ?? o.seller?.username ?? "Entrenador",
    amount: o.amount,
    qty: o.qty ?? 1,
    status: o.status,
    createdAt: o.createdAt,
    expiresAt: o.expiresAt ?? null,
    counterAmount: o.counterAmount ?? null,
    counteredAt: o.counteredAt ?? null,
    listing,
  }
}

export function useSellerOffers() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.offers(uuid ?? ""),
    queryFn: () => WigglypopService.getSellerOffers<any[]>(uuid!),
    select: (rows): WpOffer[] => rows.map((o) => toOffer(o, byDex)),
    enabled: Boolean(uuid),
  })
}

/**
 * The viewer's offers on both sides (as buyer and as the listing's seller): what Tratos lists as
 * `oferta-in` / `oferta-out`. Expiry is the server's call (it writes `caducada` on first read);
 * `dealFromOffer` also reads a past `expiresAt` as caducada for a list that went stale.
 */
export function useUserOffers() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.userOffers(uuid ?? ""),
    queryFn: () => WigglypopService.getUserOffers<any[]>(uuid!),
    select: (rows): WpOffer[] => rows.map((o) => toOffer(o, byDex)),
    enabled: Boolean(uuid),
  })
}

/** The viewer's standing in every auction they bid on (one row each). */
export function useUserBids() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.userBids(uuid ?? ""),
    queryFn: () => WigglypopService.getUserBids<any[]>(uuid!),
    select: (rows): WpMyBid[] =>
      rows.map((b) => {
        const listing: WpListing | null = b.listing && b.listing.id ? toListing(b.listing, byDex) : null
        const mine = Number(b.myTopBid ?? 0)
        const current = Number(b.currentBid ?? mine)
        return {
          listingId: b.listingId ?? b.listing?.id,
          listing,
          amount: mine,
          currentBid: current,
          minNextBid: b.minNextBid != null ? Number(b.minNextBid) : null,
          outbid: typeof b.outbid === "boolean" ? b.outbid : b.leading === false,
          status: b.status ?? "activo",
          endsAt: b.endsAt ?? null,
          createdAt: b.lastBidAt ?? new Date(0).toISOString(),
        }
      }),
    enabled: Boolean(uuid),
  })
}

export function useSellerTrades() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.trades(uuid ?? ""),
    queryFn: () => WigglypopService.getSellerTrades<any[]>(uuid!),
    select: (rows): WpTradeOffer[] =>
      rows.map((t) => ({
        id: t.id,
        listingId: t.listingId,
        listingTitle: t.listing?.title ?? "Anuncio",
        proposerUuid: t.proposer?.uuid ?? "",
        proposerName: t.proposer?.username ?? "Entrenador",
        offered: toMon(t.offeredSnapshot ?? {}, byDex),
        status: t.status,
        createdAt: t.createdAt,
      })),
    enabled: Boolean(uuid),
  })
}

const TRADE_STATUSES: ReadonlyArray<WpTrade["status"]> = [
  "pendiente",
  "aceptada",
  "rechazada",
  "retirada",
  "revision",
  "completada",
  "cancelada",
]

const stamp = (v: unknown): string | null => (v ? String(v) : null)

/** A server trade row -> the view-model. Tolerant: the delivery stamps and incident came with SL5. */
export function toTrade(raw: any, byDex: Record<number, Pokemon>): WpTrade {
  const listing: WpListing | null = raw.listing && raw.listing.id ? toListing(raw.listing, byDex) : null
  const owner = raw.owner ?? raw.listing?.seller ?? listing?.seller
  const inc = raw.incident
  return {
    id: raw.id,
    listingId: raw.listingId ?? raw.listing?.id,
    listing,
    listingTitle: raw.listing?.title ?? "Anuncio",
    proposer: { uuid: raw.proposer?.uuid ?? "", username: raw.proposer?.username ?? "Entrenador" },
    owner: { uuid: owner?.uuid ?? "", username: owner?.username ?? "Entrenador" },
    offered: toMon(raw.offeredSnapshot ?? {}, byDex),
    status: TRADE_STATUSES.includes(raw.status) ? raw.status : "cancelada",
    createdAt: raw.createdAt,
    respondedAt: stamp(raw.respondedAt),
    proposerDeliveredAt: stamp(raw.proposerDeliveredAt),
    ownerDeliveredAt: stamp(raw.ownerDeliveredAt),
    proposerConfirmedAt: stamp(raw.proposerConfirmedAt),
    ownerConfirmedAt: stamp(raw.ownerConfirmedAt),
    completedAt: stamp(raw.completedAt),
    incident: inc
      ? {
          reason: inc.reason,
          text: inc.text ?? "",
          openedBy: inc.openedBy,
          openedAt: inc.openedAt,
          resolution: inc.resolution ?? null,
          resolvedBy: inc.resolvedBy ?? null,
          resolvedAt: inc.resolvedAt ?? null,
        }
      : null,
  }
}

/** The viewer's trades on both sides (proposer and listing owner): Tratos lists them as `cambio-out` / `cambio-in`. */
export function useUserTrades() {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.userTrades(uuid ?? ""),
    queryFn: () => WigglypopService.getUserTrades<any[]>(uuid!),
    select: (rows): WpTrade[] => rows.map((t) => toTrade(t, byDex)),
    enabled: Boolean(uuid),
  })
}

/** One trade by id, for a deal opened from a link that is not in the player's own list (an admin ruling on an incident). */
export function useTrade(id: number | null) {
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.trade(id ?? 0),
    queryFn: () => WigglypopService.getTrade<any>(id!),
    select: (raw): WpTrade => toTrade(raw, byDex),
    enabled: id !== null,
    retry: false,
  })
}

export function useSeller(uuid: string | null) {
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.seller(uuid ?? ""),
    queryFn: () => WigglypopService.getSeller<any>(uuid!),
    // The seller endpoint returns WigglypopSellerEntity: the person ref is NESTED under
    // `seller`, the review COUNT is `reviewCount`, and `reviews` is the review ARRAY.
    // Feeding the whole entity to toSeller (which reads flat uuid/username/reviews) drops
    // the name to "Entrenador" and the count to an array — so flatten it here.
    select: (raw) => ({
      seller: toSeller({
        uuid: raw.seller?.uuid ?? uuid,
        username: raw.seller?.username,
        rating: raw.rating,
        reviews: raw.reviewCount,
        sales: raw.sales,
      }),
      activeListings: raw.activeListings ?? 0,
      reviews: (raw.reviews ?? []).map(
        (r: any): WpReview => ({
          id: r.id,
          orderId: r.orderId,
          reviewerName: r.reviewer?.username ?? r.reviewerName ?? "Entrenador",
          rating: Number(r.rating) || 0,
          body: r.body ?? "",
          createdAt: r.createdAt,
        }),
      ),
    }),
    enabled: Boolean(uuid),
  })
}

const PUESTO_TABS: WpPuestoTab[] = ["activo", "pausado", "vendido", "todos"]
/** The API names its tabs in the plural (activos, pausados, vendidos, todos). */
const PLURAL: Record<WpPuestoTab, string> = {
  activo: "activos",
  pausado: "pausados",
  vendido: "vendidos",
  todos: "todos",
}

/** `GET puesto` -> the view-model. Tolerant on the envelope: `items`/`total`/`counts`/`kpis`. */
export function toPuesto(raw: any, byDex: Record<number, Pokemon>, page: number, limit: number): WpPuesto {
  const counts = {} as Record<WpPuestoTab, number>
  for (const tab of PUESTO_TABS) counts[tab] = Number(raw?.counts?.[tab] ?? raw?.counts?.[PLURAL[tab]] ?? 0)
  const k = raw?.kpis ?? {}
  return {
    rows: (raw?.items ?? []).map(
      (it: any): WpPuestoRow => ({
        listing: toListing(it, byDex),
        views: it.views ?? 0,
        saves: it.saves ?? 0,
        soldPrice: it.soldPrice ?? null,
        soldAt: it.soldAt ?? null,
      }),
    ),
    total: Number(raw?.total ?? 0),
    page: Number(raw?.page ?? page),
    limit: Number(raw?.limit ?? limit),
    counts,
    kpis: {
      enVenta: Number(k.enVenta ?? 0),
      vendidoMes: Number(k.vendidoMes ?? 0),
      valoracion: Number(k.valoracion ?? 0),
      porCobrar: Number(k.porCobrar ?? 0),
    },
  }
}

export const PUESTO_PAGE_SIZE = 12

/** The signed-in seller's own stall: any status, counts per tab and KPIs, paged on the server. */
export function usePuesto(tab: WpPuestoTab, page: number) {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  return useQuery({
    queryKey: wpKeys.puesto(uuid ?? "", tab, page),
    queryFn: () => WigglypopService.getPuesto<any>({ tab: PLURAL[tab], page, limit: PUESTO_PAGE_SIZE }),
    select: (raw) => toPuesto(raw, byDex, page, PUESTO_PAGE_SIZE),
    placeholderData: keepPreviousData,
    enabled: Boolean(uuid),
  })
}

/**
 * The Pokémon the seller already has up for sale (`pokemonKey`s of every listing still holding
 * its Pokémon: activo, reservado, pausado), read from their own stall so Vender can flag those
 * PC slots «En venta» instead of letting a second publish fail at the server. One page of 100,
 * the API's cap; the server's WP_ALREADY_LISTED still guards anything beyond it.
 */
export function useListedMonKeys(): Set<string> {
  const uuid = useWpUuid()
  const byDex = useSpeciesByDex()
  const { data } = useQuery({
    queryKey: ["wigglypop", "puesto", uuid ?? "", "listed-keys"] as const,
    queryFn: () => WigglypopService.getPuesto<any>({ tab: "todos", page: 1, limit: 100 }),
    select: (raw) => toPuesto(raw, byDex, 1, 100).rows,
    enabled: Boolean(uuid),
  })
  return useMemo(() => {
    const keys = new Set<string>()
    for (const row of data ?? []) {
      const st = row.listing.status
      if (st !== "activo" && st !== "reservado" && st !== "pausado") continue
      for (const m of row.listing.mons) if (m.pokemonKey) keys.add(m.pokemonKey)
    }
    return keys
  }, [data])
}

/**
 * The wallet. This is the player's REAL StarBank balance — Wigglypop has no
 * currency of its own, and every price in the app is money that actually moves.
 */
export function useBalance() {
  const uuid = useWpUuid()
  return useQuery({
    queryKey: wpKeys.balance(uuid ?? ""),
    queryFn: () => rotomGETOrThrow<{ balance: number }>(`/starbank/balance/${uuid}`),
    select: (d) => d.balance,
    enabled: Boolean(uuid),
  })
}

// ── writes ───────────────────────────────────────────────────────────────────

/** Everything a purchase touches: the balance, the ledger, and the listing's status. */
function useInvalidateAfterMoney() {
  const qc = useQueryClient()
  const uuid = useWpUuid()
  return () => {
    if (!uuid) return
    void qc.invalidateQueries({ queryKey: ["wigglypop", "listings"] })
    void qc.invalidateQueries({ queryKey: wpKeys.orders(uuid) })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "order"] })
    void qc.invalidateQueries({ queryKey: wpKeys.balance(uuid) })
  }
}

export function useToggleWatch() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const qc = useQueryClient()
  const setPending = useWatchPending((s) => s.set)
  const clearPending = useWatchPending((s) => s.clear)
  return useMutation({
    mutationFn: (listingId: number) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.toggleWatch<{ watching: boolean }>(uuid, listingId)
    },
    // Optimistic: the heart flips now; the server answer (or the refetch) settles it.
    onMutate: (listingId) => {
      const cached = uuid ? qc.getQueryData<{ items?: Array<{ id: number }> }>(wpKeys.watchlist(uuid)) : undefined
      const was = useWatchPending.getState().pending[listingId] ?? (cached?.items ?? []).some((l) => l.id === listingId)
      setPending(listingId, !was)
    },
    onSuccess: async (res, listingId) => {
      toast(res.watching ? t("toast.watchAdded") : t("toast.watchRemoved"), "success")
      if (uuid) await qc.invalidateQueries({ queryKey: wpKeys.watchlist(uuid) })
      clearPending(listingId)
      void qc.invalidateQueries({ queryKey: ["wigglypop", "listings"] })
    },
    // Rollback: dropping the pending entry puts the heart back where the server has it.
    onError: (e: unknown, listingId) => {
      clearPending(listingId)
      toast(userMessageFrom(e, t("toast.watchUpdateError")), "error")
    },
  })
}

/**
 * THE buy. One escrow payment for the whole basket.
 *
 * `idempotencyKey` is a `crypto.randomUUID()` the caller mints ONCE per dialog open and
 * reuses on every retry of that open: a replay returns the first order instead of charging
 * twice. `toastErrors: false` lets a dialog show the mapped error itself (`wpErrorKey`).
 */
export function useCreateOrder({ toastErrors = true }: { toastErrors?: boolean } = {}) {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  const byDex = useSpeciesByDex()
  return useMutation({
    mutationFn: ({
      lines,
      idempotencyKey,
    }: {
      lines: Array<{ listingId: number; qty: number }>
      idempotencyKey: string
    }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.createOrder<any>({ buyerUuid: uuid, lines }, idempotencyKey)
    },
    onSuccess: (raw) => {
      invalidate()
      return toOrder(raw, byDex)
    },
    onError: (e: unknown) => {
      if (toastErrors) toast(userMessageFrom(e, t("toast.orderCreateError")), "error")
    },
  })
}

/**
 * A party of a `transferido` order opens its one incident. No toast on error: the dialog
 * reads `mutation.error`, shows the mapped message and keeps what the player typed.
 */
export function useOpenIncident() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  return useMutation({
    mutationFn: ({
      orderId,
      reason,
      text,
    }: {
      orderId: number
      reason: WpIncidentReason
      text: string
    }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.openIncident(orderId, { actorUuid: uuid, reason, text })
    },
    onSuccess: () => {
      toast(t("toast.incidentOpened"), "success")
      invalidate()
    },
  })
}

/** WINGULL2_ADMIN: pay the seller (`liberar`) or refund the buyer (`devolver`). Errors stay on the mutation. */
export function useResolveIncident() {
  const t = useTranslations("wigglypop")
  const invalidate = useInvalidateAfterMoney()
  return useMutation({
    mutationFn: ({
      orderId,
      resolution,
    }: {
      orderId: number
      resolution: WpIncidentResolution
    }) => WigglypopService.resolveIncident(orderId, { resolution }),
    onSuccess: () => {
      toast(t("toast.incidentResolved"), "success")
      invalidate()
    },
  })
}

/** Buyer confirms receipt — this is what actually releases the money to the seller. */
export function useConfirmOrder() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  return useMutation({
    mutationFn: (orderId: number) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.confirmOrder(orderId, uuid)
    },
    onSuccess: () => {
      toast(t("toast.orderConfirmed"), "success")
      invalidate()
    },
    onError: (e: unknown) => toast(userMessageFrom(e, t("toast.orderConfirmError")), "error"),
  })
}

/** Seller says they handed it over in-game. Manual-custody path only. */
export function useMarkTransferred() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  return useMutation({
    mutationFn: (orderId: number) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.markTransferred(orderId, uuid)
    },
    onSuccess: () => {
      toast(t("toast.markTransferred"), "success")
      invalidate()
    },
    onError: (e: unknown) => toast(userMessageFrom(e, t("toast.markTransferredError")), "error"),
  })
}

export function useCancelOrder() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  return useMutation({
    mutationFn: (orderId: number) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.cancelOrder(orderId, uuid)
    },
    onSuccess: () => {
      toast(t("toast.orderCancelled"), "success")
      invalidate()
    },
    onError: (e: unknown) => toast(userMessageFrom(e, t("toast.orderCancelError")), "error"),
  })
}

/**
 * Place a bid. No toast on error: the dialog shows `wpErrorKey(error)`. A bid refused because the
 * floor moved (`WP_BID_TOO_LOW`) or the auction closed (`WP_AUCTION_ENDED`) refetches the listing, so the
 * dialog's «mínimo» is the new one the moment the message appears.
 */
export function usePlaceBid() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ listingId, amount }: { listingId: number; amount: number }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.placeBid({ listingId, bidderUuid: uuid, amount })
    },
    onSuccess: (_d, { listingId }) => {
      toast(t("toast.bidPlaced"), "success")
      invalidate()
      void qc.invalidateQueries({ queryKey: wpKeys.listing(listingId) })
      void qc.invalidateQueries({ queryKey: wpKeys.bids(listingId) })
      void qc.invalidateQueries({ queryKey: ["wigglypop", "user-bids"] })
    },
    onError: (_e, { listingId }) => {
      void qc.invalidateQueries({ queryKey: wpKeys.listing(listingId) })
      void qc.invalidateQueries({ queryKey: wpKeys.bids(listingId) })
    },
  })
}

/** Send an offer. `qty` only for item listings. No toast on error: the dialog shows the mapped message. */
export function useCreateOffer() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      listingId,
      amount,
      qty,
    }: {
      listingId: number
      amount: number
      qty?: number
    }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.createOffer({ listingId, buyerUuid: uuid, amount, qty })
    },
    onSuccess: (_d, { listingId }) => {
      toast(t("toast.offerSent"), "success")
      void qc.invalidateQueries({ queryKey: wpKeys.listing(listingId) })
      void qc.invalidateQueries({ queryKey: ["wigglypop", "user-offers"] })
    },
  })
}

export type WpOfferVerb = "accept" | "reject" | "counter" | "withdraw" | "acceptCounter"

/**
 * One answer to an offer, for either side: the seller accepts, rejects or counters; the buyer
 * withdraws (also how a counter is declined) or accepts the counter. The server decides authorship;
 * the buttons only show what `dealFromOffer` allows. Accepting creates an order (and moves money), so
 * it refreshes orders, balance and listings too. No toast on error: the deal shows the mapped
 * message (`WP_OFFER_EXPIRED`, `WP_INSUFFICIENT_FUNDS`, `WP_ORDER_STATE_LOCKED`...) next to the buttons.
 */
export function useOfferAction() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterMoney()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, verb, amount }: { id: number; verb: WpOfferVerb; amount?: number }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      switch (verb) {
        case "accept":
          return WigglypopService.acceptOffer<unknown>(id, uuid)
        case "reject":
          return WigglypopService.rejectOffer<unknown>(id, uuid)
        case "counter":
          return WigglypopService.counterOffer<unknown>(id, { actorUuid: uuid, amount: amount ?? 0 })
        case "withdraw":
          return WigglypopService.withdrawOffer<unknown>(id, uuid)
        case "acceptCounter":
          return WigglypopService.acceptCounter<unknown>(id, uuid)
      }
    },
    onSuccess: (_d, { verb }) => {
      toast(
        t(
          verb === "accept" || verb === "acceptCounter"
            ? "toast.offerAccepted"
            : verb === "reject"
              ? "toast.offerRejected"
              : verb === "counter"
                ? "toast.counterSent"
                : "toast.offerWithdrawn",
        ),
        "success",
      )
      invalidate()
    },
    // A refused answer (expired, already answered) means the list is out of date: refetch it.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["wigglypop", "user-offers"] })
      void qc.invalidateQueries({ queryKey: ["wigglypop", "offers"] })
    },
  })
}

/**
 * Publish. `idempotencyKey` is minted by the form once per attempt and reused on a retry, so a
 * double click or a lost response never creates two listings. No toast on error: the form
 * shows the mapped message next to the field it is about.
 */
export function useCreateListing() {
  const t = useTranslations("wigglypop")
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: unknown; idempotencyKey: string }) =>
      WigglypopService.createListing<any>(body, idempotencyKey),
    onSuccess: () => {
      toast(t("toast.listingPublished"), "success")
      void qc.invalidateQueries({ queryKey: ["wigglypop", "listings"] })
      void qc.invalidateQueries({ queryKey: ["wigglypop", "puesto"] })
      void qc.invalidateQueries({ queryKey: ["wigglypop", "pc"] })
    },
  })
}

function useInvalidateStall() {
  const qc = useQueryClient()
  const uuid = useWpUuid()
  return (id?: number) => {
    void qc.invalidateQueries({ queryKey: ["wigglypop", "listings"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "puesto"] })
    if (id !== undefined) void qc.invalidateQueries({ queryKey: wpKeys.listing(id) })
    if (uuid) void qc.invalidateQueries({ queryKey: wpKeys.seller(uuid) })
  }
}

/**
 * PATCH a listing: `status` only between `activo` and `pausado`, or `price`. The server refuses
 * the rest (`WP_STATUS_TRANSITION`, an auction with bids). No toast on error: callers show
 * `wpErrorKey(error)` where the action was taken.
 */
export function usePatchListing() {
  const uuid = useWpUuid()
  const invalidate = useInvalidateStall()
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: { status?: "activo" | "pausado"; price?: number } }) => {
      if (!uuid) throw new Error("no session")
      return WigglypopService.updateListing<any>(id, { ...patch, actorUuid: uuid })
    },
    onSuccess: (_d, { id }) => invalidate(id),
  })
}

/** Cancel a listing (DELETE): releases the PC lock. */
export function useDeleteListing() {
  const uuid = useWpUuid()
  const invalidate = useInvalidateStall()
  return useMutation({
    mutationFn: (id: number) => {
      if (!uuid) throw new Error("no session")
      return WigglypopService.deleteListing<unknown>(id, uuid)
    },
    onSuccess: (_d, id) => invalidate(id),
  })
}

/** A buyer reviews one seller of a completed order. The dialog shows the mapped error. */
export function useCreateReview() {
  const uuid = useWpUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { orderId: number; sellerUuid: string; rating: number; body?: string }) => {
      if (!uuid) throw new Error("no session")
      return WigglypopService.createReview<unknown>({ ...v, reviewerUuid: uuid })
    },
    // Success or a refused repeat both mean the seller now has a review from this buyer.
    onSettled: (_d, _e, v) => {
      if (uuid) void qc.invalidateQueries({ queryKey: wpKeys.orders(uuid) })
      void qc.invalidateQueries({ queryKey: ["wigglypop", "order"] })
      void qc.invalidateQueries({ queryKey: wpKeys.seller(v.sellerUuid) })
    },
  })
}

// ── trade writes ─────────────────────────────────────────────────────────────

/** Everything a trade step touches: the trade lists, the listing (reservado/activo/vendido), the stall and the PC locks. */
function useInvalidateAfterTrade() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ["wigglypop", "user-trades"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "trades"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "trade"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "listings"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "listing"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "puesto"] })
    void qc.invalidateQueries({ queryKey: ["wigglypop", "pc"] })
  }
}

/** Propose a swap. No toast on error: the dialog shows `wpErrorKey(error)` and keeps the chosen Pokémon. */
export function useCreateTrade() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterTrade()
  return useMutation({
    mutationFn: (v: { listingId: number; pokemonKey: string; box: number; index: number }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.createTrade<unknown>({
        listingId: v.listingId,
        proposerUuid: uuid,
        offered: { pokemonKey: v.pokemonKey, sourceBox: v.box, sourceIndex: v.index },
      })
    },
    onSuccess: () => {
      toast(t("toast.tradeSent"), "success")
      invalidate()
    },
  })
}

export type WpTradeVerb = "accept" | "reject" | "delivered" | "confirm" | "cancel"

/**
 * One step of a trade for either side. The server owns who may do what; the buttons only show what
 * `dealFromTrade` allows. No toast on error: the deal shows the mapped message next to the buttons
 * (`WP_ORDER_STATE_LOCKED` when the other side moved first, `WP_ALREADY_LISTED` when accepting is refused).
 */
export function useTradeAction() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterTrade()
  return useMutation({
    mutationFn: ({ id, verb }: { id: number; verb: WpTradeVerb }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      switch (verb) {
        case "accept":
          return WigglypopService.acceptTrade<unknown>(id, uuid)
        case "reject":
          return WigglypopService.rejectTrade<unknown>(id, uuid)
        case "delivered":
          return WigglypopService.markTradeDelivered<unknown>(id, uuid)
        case "confirm":
          return WigglypopService.confirmTrade<unknown>(id, uuid)
        case "cancel":
          return WigglypopService.cancelTrade<unknown>(id, uuid)
      }
    },
    onSuccess: (_d, { verb }) => {
      toast(t(`toast.trade.${verb}`), "success")
    },
    // Success or a refusal both mean the list may be out of date.
    onSettled: () => invalidate(),
  })
}

/** A party opens the trade's one incident. Errors stay on the mutation for the dialog. */
export function useOpenTradeIncident() {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const invalidate = useInvalidateAfterTrade()
  return useMutation({
    mutationFn: ({ tradeId, reason, text }: { tradeId: number; reason: WpIncidentReason; text: string }) => {
      if (!uuid) throw new Error(t("toast.sessionNotStarted"))
      return WigglypopService.openTradeIncident(tradeId, { actorUuid: uuid, reason, text })
    },
    onSuccess: () => {
      toast(t("toast.incidentOpened"), "success")
      invalidate()
    },
  })
}

/** WINGULL2_ADMIN: complete the trade on paper or call it off. Errors stay on the mutation. */
export function useResolveTrade() {
  const t = useTranslations("wigglypop")
  const invalidate = useInvalidateAfterTrade()
  return useMutation({
    mutationFn: ({ tradeId, resolution }: { tradeId: number; resolution: WpTradeResolution }) =>
      WigglypopService.resolveTrade(tradeId, { resolution }),
    onSuccess: () => {
      toast(t("toast.incidentResolved"), "success")
      invalidate()
    },
  })
}

// ── saved searches («Lo busco») ──────────────────────────────────────────────

const toSavedSearch = (r: any): WpSavedSearch => ({
  id: r.id,
  name: String(r.name ?? ""),
  criteria: r.criteria && typeof r.criteria === "object" ? r.criteria : {},
  alerts: Boolean(r.alerts),
  createdAt: r.createdAt ?? "",
})

/** The player's saved searches, newest first. Accepts a bare array or `{items}`. */
export function useSavedSearches() {
  const uuid = useWpUuid()
  return useQuery({
    queryKey: wpKeys.savedSearches(uuid ?? ""),
    queryFn: () => WigglypopService.getSavedSearches<any>(),
    select: (raw): WpSavedSearch[] =>
      (Array.isArray(raw) ? raw : (raw?.items ?? []))
        .map(toSavedSearch)
        .sort((a: WpSavedSearch, b: WpSavedSearch) => b.id - a.id),
    enabled: Boolean(uuid),
  })
}

/** Errors are shown in the dialog (`wpErrorKey`), so no toast here. */
export function useCreateSavedSearch() {
  const uuid = useWpUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { name: string; criteria: WpSavedSearch["criteria"]; alerts: boolean }) =>
      WigglypopService.createSavedSearch<unknown>({ ...v, userUuid: uuid ?? "" }),
    onSettled: () => {
      if (uuid) void qc.invalidateQueries({ queryKey: wpKeys.savedSearches(uuid) })
    },
  })
}

/** Alerts toggle: the switch flips at once and rolls back if the server refuses. */
export function useUpdateSavedSearch() {
  const uuid = useWpUuid()
  const qc = useQueryClient()
  const key = wpKeys.savedSearches(uuid ?? "")
  return useMutation({
    mutationFn: (v: { id: number; alerts?: boolean; name?: string }) => {
      const { id, ...body } = v
      return WigglypopService.updateSavedSearch<unknown>(id, { ...body, userUuid: uuid ?? "" })
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<any>(key)
      const patch = (rows: any[]) => rows.map((r) => (r.id === v.id ? { ...r, ...v } : r))
      qc.setQueryData(key, (old: any) => (Array.isArray(old) ? patch(old) : old?.items ? { ...old, items: patch(old.items) } : old))
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev !== undefined) qc.setQueryData(key, ctx.prev)
    },
    onSettled: () => {
      if (uuid) void qc.invalidateQueries({ queryKey: key })
    },
  })
}

export function useDeleteSavedSearch() {
  const uuid = useWpUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => WigglypopService.deleteSavedSearch<unknown>(id, uuid ?? ""),
    onSettled: () => {
      if (uuid) void qc.invalidateQueries({ queryKey: wpKeys.savedSearches(uuid) })
    },
  })
}
