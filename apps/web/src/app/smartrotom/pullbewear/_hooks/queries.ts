"use client"

import { useCallback, useMemo } from "react"
import { useSession } from "next-auth/react"
import { useTranslations } from "next-intl"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiErrorCodeFrom, rotomAuthedDELETEOrThrow, rotomAuthedGETOrThrow, rotomAuthedPOSTOrThrow, rotomAuthedPUTOrThrow, rotomGETOrThrow } from "@/services/boffAPI"
import { darCaja, getMcUserData } from "@/services/mcef/mcefApi"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import type { GiftLine, PbCatalogue, PbPlayer, PbQuote, PbSavedItem, PbTicket, PbWardrobeItem } from "../_types"
import { useBasketStore } from "../_stores/basketStore"

export const pbKeys = {
  catalogue: ["pullbewear", "catalogue"] as const,
  wardrobe: (uuid?: string | null) => ["pullbewear", "wardrobe", uuid ?? ""] as const,
  saved: (uuid?: string | null) => ["pullbewear", "saved", uuid ?? ""] as const,
  balance: (uuid?: string | null) => ["pullbewear", "balance", uuid ?? ""] as const,
  quote: ["pullbewear", "quote"] as const,
  players: (q: string) => ["pullbewear", "players", q] as const,
  jar: ["pullbewear", "jar"] as const,
}

export type PbAccountState = "loading" | "signedOut" | "unlinked" | "ready"

export interface PbAccount {
  state: PbAccountState
  uuid: string | null
  offline: boolean
}

/**
 * Who is shopping. `ready` is a signed-in player with a linked Minecraft account and a Bearer to
 * send; `signedOut` and `unlinked` browse the shop on the mannequin and cannot buy; `offline` is the
 * browser's own connection state.
 */
export function useAccount(): PbAccount {
  const { data: session, status } = useSession()
  const uuid = useRotomUuid()
  const online = useOnline()

  let state: PbAccountState
  if (status === "loading") state = "loading"
  else if (status !== "authenticated") state = "signedOut"
  else if (!uuid) state = "unlinked"
  else if (!session?.user?.accessToken) state = "loading"
  else state = "ready"

  return { state, uuid: state === "ready" ? uuid : null, offline: !online }
}

/** The shop: public, so guests see it too. */
export function useCatalogue() {
  return useQuery({
    queryKey: pbKeys.catalogue,
    queryFn: () => rotomGETOrThrow<PbCatalogue>("/pullbewear/catalogue"),
    staleTime: 10 * 60_000,
  })
}

/** What the player owns, with where each piece is on its way to the game. */
export function useWardrobe() {
  const { uuid } = useAccount()
  return useQuery({
    queryKey: pbKeys.wardrobe(uuid),
    queryFn: () => rotomAuthedGETOrThrow<PbWardrobeItem[]>("/pullbewear/wardrobe"),
    enabled: Boolean(uuid),
    staleTime: 30_000,
    retry: false,
  })
}

/** The ids of every garment the player owns, for the TUYO stamps. Empty for a guest. */
export function useOwnedIds(): Set<string> {
  const { data } = useWardrobe()
  return useMemo(() => new Set((data ?? []).map((i) => i.garmentId)), [data])
}

export interface PbSaved {
  /** A player with a linked account: hearts show. A guest or an unlinked session never sees a fake control. */
  enabled: boolean
  /** Newest first. */
  list: PbSavedItem[] | undefined
  isPending: boolean
  isError: boolean
  refetch: () => void
  count: number
  isSaved: (garmentId: string) => boolean
  /** Saves or removes at once; a refusal puts it back and says so. */
  toggle: (garmentId: string) => void
}

/** The heart: one server row per player and garment, so the list follows them between game and browser. */
export function useSaved(): PbSaved {
  const t = useTranslations("pullbewear.saved")
  const { uuid } = useAccount()
  const qc = useQueryClient()
  const key = pbKeys.saved(uuid)
  const query = useQuery({
    queryKey: key,
    queryFn: () => rotomAuthedGETOrThrow<PbSavedItem[]>("/pullbewear/saved"),
    enabled: Boolean(uuid),
    staleTime: 60_000,
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: ({ garmentId, save }: { garmentId: string; save: boolean }) => {
      const url = `/pullbewear/saved/${encodeURIComponent(garmentId)}`
      return save ? rotomAuthedPUTOrThrow<void>(url, {}) : rotomAuthedDELETEOrThrow<void>(url, {})
    },
    networkMode: "always",
    onMutate: async ({ garmentId, save }) => {
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<PbSavedItem[]>(key)
      const rest = (before ?? []).filter((i) => i.garmentId !== garmentId)
      qc.setQueryData<PbSavedItem[]>(key, save ? [{ garmentId, savedAt: new Date().toISOString() }, ...rest] : rest)
      return { before }
    },
    onError: (_error, _vars, context) => {
      qc.setQueryData(key, context?.before)
      toast(t("failed"), "error")
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })

  const list = query.data
  const ids = useMemo(() => new Set((list ?? []).map((i) => i.garmentId)), [list])
  const { mutate } = mutation
  const toggle = useCallback((garmentId: string) => mutate({ garmentId, save: !ids.has(garmentId) }), [mutate, ids])
  const isSaved = useCallback((garmentId: string) => ids.has(garmentId), [ids])

  return {
    enabled: Boolean(uuid),
    list,
    isPending: query.isPending,
    isError: query.isError,
    refetch: () => void query.refetch(),
    count: ids.size,
    isSaved,
    toggle,
  }
}

/** The main StarBank balance, off the existing route (the path uuid is discarded server-side). */
export function useBalance() {
  const { uuid } = useAccount()
  return useQuery({
    queryKey: pbKeys.balance(uuid),
    queryFn: async () => (await rotomAuthedGETOrThrow<{ balance: number }>(`/starbank/balance/${uuid}`)).balance,
    enabled: Boolean(uuid),
    staleTime: 15_000,
    retry: false,
  })
}

/**
 * What the server would charge for these lines right now. Keyed by the sorted ids, fetched only
 * while the Cesta is open, and refetched on every open: the price, the sale window and the
 * ownership are the server's, and the sheet only draws them.
 */
export function useQuote(lines: string[], gifts: GiftLine[], enabled: boolean) {
  const { uuid, offline } = useAccount()
  const sorted = [...lines].sort()
  const giftIds = gifts.map((g) => `${g.garmentId}|${g.to}`).sort()
  const body = { lines: [...sorted.map((garmentId) => ({ garmentId })), ...giftIds.map((id) => ({ garmentId: id.split("|")[0], giftTo: id.split("|")[1] }))] }
  return useQuery({
    queryKey: [...pbKeys.quote, uuid ?? "", sorted.join(","), giftIds.join(",")] as const,
    queryFn: () => rotomAuthedPOSTOrThrow<PbQuote>("/pullbewear/quote", body),
    enabled: enabled && Boolean(uuid) && body.lines.length > 0 && !offline,
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
    placeholderData: (previous) => previous,
  })
}

/** Checkout refusals that mean the quote no longer matches the server. */
const STALE_QUOTE_CODES = new Set(["PB_ALREADY_OWNED", "PB_QUOTE_CHANGED", "PB_GIFT_INVALID", "BANK_INSUFFICIENT_FUNDS_PURCHASE"])

export interface CheckoutInput {
  lines: string[]
  gifts: GiftLine[]
  basketKey: string
  expectedTotal: number
}

/**
 * Pays the basket in one call. The key and the lines come from the basket, so a retry after a
 * lost response or a failed charge sends exactly the same pair and gets the same ticket. Only an
 * answer that says the quote is stale refetches it, so the sheet shows what changed. A lost response
 * carries no code: the quote is kept, and Reintentar replays the key and gets the stored ticket
 * instead of a basket emptied by its own purchase. The mutation never retries on its own.
 */
export function useCheckout() {
  const { uuid } = useAccount()
  const qc = useQueryClient()
  const paid = useBasketStore((s) => s.paid)
  return useMutation({
    mutationFn: ({ lines, gifts, basketKey, expectedTotal }: CheckoutInput) =>
      rotomAuthedPOSTOrThrow<PbTicket>("/pullbewear/checkout", {
        lines: [
          ...lines.map((garmentId) => ({ garmentId })),
          ...gifts.map((g) => ({ garmentId: g.garmentId, giftTo: g.to, ...(g.note ? { note: g.note } : {}) })),
        ],
        basketKey,
        expectedTotal,
      }),
    networkMode: "always",
    onSuccess: (ticket) => {
      paid(ticket)
      qc.setQueryData(pbKeys.balance(uuid), ticket.balanceAfter)
      void qc.invalidateQueries({ queryKey: pbKeys.wardrobe(uuid) })
      void qc.invalidateQueries({ queryKey: pbKeys.quote })
    },
    onError: (error) => {
      const code = apiErrorCodeFrom(error)
      if (code && STALE_QUOTE_CODES.has(code)) void qc.invalidateQueries({ queryKey: pbKeys.quote })
    },
  })
}

/** Players whose name starts with `q`, off the note-sharing search (session, 2+ characters, at most 10). */
export function usePlayerSearch(q: string) {
  const { uuid, offline } = useAccount()
  return useQuery({
    queryKey: pbKeys.players(q),
    queryFn: () => rotomAuthedGETOrThrow<PbPlayer[]>(`/documents/players?q=${encodeURIComponent(q)}`),
    enabled: Boolean(uuid) && !offline && q.length >= 2,
    staleTime: 30_000,
    retry: false,
  })
}

/**
 * Whether this jar can deliver skins: it speaks the source protocol AND reports the Armourer's
 * Workshop skin flag. A jar without them must never be asked: the Caja would carry a blank item.
 * `null` while the game has not answered; always `false` outside the game.
 */
export function useJarCanDeliver(): boolean | null {
  const inGame = useIsMinecraft()
  const query = useQuery({
    queryKey: pbKeys.jar,
    queryFn: async () => {
      const res = await getMcUserData()
      return res.data?.cajaProtocol === "source" && res.data?.cajaSkinDelivery === true
    },
    enabled: inGame,
    staleTime: Infinity,
    retry: false,
  })
  if (!inGame) return false
  return query.data ?? null
}

/**
 * Collects pieces through the mod: `darCaja("pullbewear", ids)` hands the inventory ids to the game,
 * which asks the backend what they are. The capability is checked again here, right before the call,
 * so a stale page can never send a request a jar cannot honour. A failure throws and leaves every
 * row pending. On success the rows read «Entregada» at once and the wardrobe is refetched two
 * seconds later, when the server has confirmed them.
 */
export function useCollect() {
  const { uuid } = useAccount()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (inventoryIds: number[]) => {
      const mc = await getMcUserData()
      if (!(mc.data?.cajaProtocol === "source" && mc.data?.cajaSkinDelivery === true)) {
        throw new Error("jar cannot deliver skins")
      }
      const res = await darCaja("pullbewear", inventoryIds)
      if (res.error || res.data?.status === "error") throw new Error(res.error ?? "delivery failed")
      return inventoryIds
    },
    networkMode: "always",
    onSuccess: (inventoryIds) => {
      const now = new Date().toISOString()
      qc.setQueryData<PbWardrobeItem[]>(pbKeys.wardrobe(uuid), (rows) =>
        rows?.map((r) =>
          r.inventoryId != null && inventoryIds.includes(r.inventoryId) ? { ...r, state: "delivered", deliveredAt: now } : r,
        ),
      )
      window.setTimeout(() => void qc.invalidateQueries({ queryKey: pbKeys.wardrobe(uuid) }), 2000)
    },
  })
}

export interface PbPlayerSkin {
  /** The player's skin image, or `null` when there is none to ask for. */
  url: string | null
  /** `true` when the viewer should wear the neutral mannequin: a guest, or a session with no linked player. */
  mannequin: boolean
}

/**
 * Where the viewer gets the player's skin. mc-heads answers any uuid with a PNG (64x64 or the
 * legacy 64x32) and `access-control-allow-origin: *`, so the browser, and the game's webview,
 * can read it straight onto a canvas; there is no proxy. A guest or an unlinked session gets the
 * mannequin, which the viewer draws itself. A failed fetch is the viewer's to handle.
 */
export function usePlayerSkin(uuid: string | null): PbPlayerSkin {
  return useMemo(
    () => (uuid ? { url: `https://mc-heads.net/skin/${uuid.replace(/-/g, "")}`, mannequin: false } : { url: null, mannequin: true }),
    [uuid],
  )
}
