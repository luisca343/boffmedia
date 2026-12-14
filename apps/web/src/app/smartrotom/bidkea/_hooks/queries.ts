"use client"

import { useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import type { StarBankAccount } from "@boffmedia/shared"
import { rotomAuthedGETOrThrow, rotomGETOrThrow } from "@/services/boffAPI"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useSocketState } from "@/services/useSocketState"
import useSocketStore from "@/stores/useSocketStore"
import { buyBlockedReason, type BuyReason } from "../_utils/buyReasons"
import type { BidkeaOrders, BidkeaPiece } from "./apiTypes"

export const bkKeys = {
  catalogue: ["bidkea", "catalogue"] as const,
  balance: (uuid?: string | null) => ["bidkea", "balance", uuid ?? ""] as const,
  orders: (uuid?: string | null) => ["bidkea", "orders", uuid ?? ""] as const,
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
