"use client"

import { useCallback, useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { useTranslations } from "next-intl"
import type { StarBankAccount } from "@boffmedia/shared"
import { rotomAuthedDELETEOrThrow, rotomAuthedGETOrThrow, rotomAuthedPUTOrThrow, rotomGETOrThrow } from "@/services/boffAPI"
import { staticAssetUrl } from "@/lib/assets"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useSocketState } from "@/services/useSocketState"
import useSocketStore from "@/stores/useSocketStore"
import { buyBlockedReason, type BuyReason } from "../_utils/buyReasons"
import type {
  BidkeaAmbiente,
  BidkeaAmbientesManifest,
  BidkeaEdition,
  BidkeaOrders,
  BidkeaPiece,
  BidkeaPlayer,
  BidkeaSavedPiece,
} from "./apiTypes"

export const bkKeys = {
  catalogue: ["bidkea", "catalogue"] as const,
  balance: (uuid?: string | null) => ["bidkea", "balance", uuid ?? ""] as const,
  orders: (uuid?: string | null) => ["bidkea", "orders", uuid ?? ""] as const,
  saved: (uuid?: string | null) => ["bidkea", "saved", uuid ?? ""] as const,
  ambientes: ["bidkea", "ambientes"] as const,
  editions: (uuid?: string | null) => ["bidkea", "editions", uuid ?? ""] as const,
  players: (q: string) => ["bidkea", "players", q] as const,
}

export type BkAccountState = "loading" | "signedOut" | "unlinked" | "ready"

export interface BkAccount {
  state: BkAccountState
  /** The linked player's uuid, only in the `ready` state. */
  uuid: string | null
  /** The game connection is lost (the shell's RotomConnectionBanner already says so). */
  offline: boolean
}

/**
 * Who is shopping. `ready` is a signed-in player with a linked Minecraft account and a Bearer to
 * send. Offline follows the same rule as RotomConnectionBanner: a socket that existed and dropped
 * (an idle socket outside the game is not a lost connection), or the browser itself offline.
 */
export function useBidkeaAccount(): BkAccount {
  const { data: session, status } = useSession()
  const uuid = useRotomUuid()
  const online = useOnline()
  const socket = useSocketStore((s) => s.socket)
  const { isReconnecting, isOffline, isFailed } = useSocketState()
  const socketLost = (Boolean(socket) || isFailed) && (isReconnecting || isOffline || isFailed)

  let state: BkAccountState
  if (status === "loading") state = "loading"
  else if (status !== "authenticated") state = "signedOut"
  else if (!uuid) state = "unlinked"
  else if (!session?.user?.accessToken) state = "loading"
  else state = "ready"

  return { state, uuid: state === "ready" ? uuid : null, offline: !online || socketLost }
}

/** The furniture on sale: public, so visitors browse too. Catalogue order = «Destacados». */
export function useCatalogue() {
  return useQuery({
    queryKey: bkKeys.catalogue,
    queryFn: () => rotomGETOrThrow<BidkeaPiece[]>("/bidkea/catalogue"),
    staleTime: 5 * 60_000,
  })
}

/**
 * The numbered runs (Ediciones), public so visitors see them too; a linked player's call carries
 * the session, so each run also says which number is theirs (`mine`). A failure or no runs hides
 * the Ediciones tab and the EDICIÓN flags, nothing else.
 */
export function useEditions() {
  const { state, uuid } = useBidkeaAccount()
  return useQuery({
    queryKey: bkKeys.editions(uuid),
    queryFn: () =>
      uuid ? rotomAuthedGETOrThrow<BidkeaEdition[]>("/bidkea/editions") : rotomGETOrThrow<BidkeaEdition[]>("/bidkea/editions"),
    enabled: state !== "loading",
    staleTime: 60_000,
  })
}

/** The runs by piece slug, for the flag, the panel and the cesta (empty until they load). */
export function useEditionMap(): ReadonlyMap<string, BidkeaEdition> {
  const { data } = useEditions()
  return useMemo(() => new Map((data ?? []).map((edition) => [edition.slug, edition])), [data])
}

/**
 * The main StarBank account's balance, read off the same route StarBank's own hook uses
 * (`/starbank/accounts/:uuid`, main account = type MAIN). `null` means the player has no StarBank
 * account. Only asked in the `ready` state: signed out shows nothing, never 0.
 */
export function useBalance() {
  const { uuid } = useBidkeaAccount()
  return useQuery({
    queryKey: bkKeys.balance(uuid),
    queryFn: async () => {
      const accounts = await rotomAuthedGETOrThrow<StarBankAccount[]>(`/starbank/accounts/${uuid}`)
      return accounts.find((account) => account.type === "MAIN")?.balance ?? null
    },
    enabled: Boolean(uuid),
    staleTime: 15_000,
    retry: false,
  })
}

/** Paid pieces: waiting for Recogida and the last 20 collected. Only for a linked player. */
export function useOrders() {
  const { uuid } = useBidkeaAccount()
  return useQuery({
    queryKey: bkKeys.orders(uuid),
    queryFn: () => rotomAuthedGETOrThrow<BidkeaOrders>("/bidkea/orders"),
    enabled: Boolean(uuid),
    staleTime: 30_000,
    retry: false,
  })
}

/** The shortest name start the player directory answers (its own minimum). */
export const PLAYER_SEARCH_MIN = 2

/**
 * Players whose name starts with `q`, off the existing player directory Notas shares with
 * (`GET /documents/players`: session, 2..32 characters, at most 10, never the caller). Only for a
 * linked player online.
 */
export function usePlayerSearch(q: string) {
  const { uuid, offline } = useBidkeaAccount()
  const query = q.trim()
  return useQuery({
    queryKey: bkKeys.players(query),
    queryFn: () => rotomAuthedGETOrThrow<BidkeaPlayer[]>(`/documents/players?q=${encodeURIComponent(query)}`),
    enabled: Boolean(uuid) && !offline && query.length >= PLAYER_SEARCH_MIN,
    staleTime: 30_000,
    retry: false,
  })
}

/** Pieces (not lines) waiting in Recogida, for the nav badge. */
export function usePendingCount(): number {
  const { data } = useOrders()
  return (data?.pending ?? []).reduce((sum, line) => sum + line.qty, 0)
}

/**
 * The one reason buying is blocked right now, or null. Adding to the cesta is never blocked by it
 * (the cesta is local); «Pagar» is. A balance still loading never blocks.
 */
export function useBuyReason(): BuyReason | null {
  const account = useBidkeaAccount()
  const balance = useBalance()
  return buyBlockedReason({
    online: !account.offline,
    signedIn: account.state !== "signedOut",
    linked: account.state !== "unlinked",
    hasAccount: balance.isSuccess ? balance.data !== null : undefined,
  })
}

export interface Guardados {
  /** A linked player: hearts show. Signed out or unlinked they are hidden, never a fake control (RF-47). */
  enabled: boolean
  /** The saved pieces, newest first, with today's prices (pieces off sale have `active: false`). */
  list: BidkeaSavedPiece[] | undefined
  isPending: boolean
  isError: boolean
  refetch: () => void
  count: number
  isSaved: (slug: string) => boolean
  /** Saves or removes at once; a refusal puts it back and says «No se pudo guardar». */
  toggle: (piece: BidkeaPiece) => void
}

/** Guardados: one server row per player and piece, so the list follows them between game and browser. */
export function useGuardados(): Guardados {
  const t = useTranslations("bidkea.guardados")
  const { uuid } = useBidkeaAccount()
  const client = useQueryClient()
  const key = bkKeys.saved(uuid)
  const query = useQuery({
    queryKey: key,
    queryFn: () => rotomAuthedGETOrThrow<BidkeaSavedPiece[]>("/bidkea/saved"),
    enabled: Boolean(uuid),
    staleTime: 60_000,
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: ({ piece, save }: { piece: BidkeaPiece; save: boolean }) => {
      const url = `/bidkea/saved/${encodeURIComponent(piece.slug)}`
      return save ? rotomAuthedPUTOrThrow<void>(url, {}) : rotomAuthedDELETEOrThrow<void>(url, {})
    },
    onMutate: async ({ piece, save }) => {
      await client.cancelQueries({ queryKey: key })
      const before = client.getQueryData<BidkeaSavedPiece[]>(key)
      const rest = (before ?? []).filter((item) => item.slug !== piece.slug)
      client.setQueryData<BidkeaSavedPiece[]>(
        key,
        save ? [{ ...piece, active: true, savedAt: new Date().toISOString() }, ...rest] : rest,
      )
      return { before }
    },
    onError: (_error, _vars, context) => {
      client.setQueryData(key, context?.before)
      toast(t("saveFailed"), "error")
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })

  const list = query.data
  const slugs = useMemo(() => new Set((list ?? []).map((item) => item.slug)), [list])
  const { mutate } = mutation
  const toggle = useCallback((piece: BidkeaPiece) => mutate({ piece, save: !slugs.has(piece.slug) }), [mutate, slugs])
  const isSaved = useCallback((slug: string) => slugs.has(slug), [slugs])

  return {
    enabled: Boolean(uuid),
    list,
    isPending: query.isPending,
    isError: query.isError,
    refetch: () => void query.refetch(),
    count: slugs.size,
    isSaved,
    toggle,
  }
}

/**
 * The ambientes the asset build baked (a static manifest next to the scenes, not an API route).
 * No manifest yet means no ambientes: the tab and the featured block stay hidden (plan D19).
 */
export function useAmbientes() {
  return useQuery({
    queryKey: bkKeys.ambientes,
    queryFn: async (): Promise<BidkeaAmbiente[]> => {
      const response = await fetch(staticAssetUrl("/smartrotom/bidkea/ambientes.json"))
      if (response.status === 404) return []
      if (!response.ok) throw new Error(`ambientes.json: HTTP ${response.status}`)
      const manifest = (await response.json()) as Partial<BidkeaAmbientesManifest>
      return Array.isArray(manifest.ambientes) ? manifest.ambientes : []
    },
    staleTime: 10 * 60_000,
  })
}
