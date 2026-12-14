"use client"

import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { MinaService } from "@/services/api/smartrotom/minaService"
import { orThrow } from "@/services/http/core"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { HISTORY_PAGE_SIZE, pageRounds } from "../_utils/panels"

/** Query keys. Per-player keys carry the uuid so a session switch never serves another player's data. */
export const minaKeys = {
  energy: (uuid: string) => ["mina", "energy", uuid] as const,
  unclaimed: (uuid: string) => ["mina", "unclaimed", uuid] as const,
  history: (uuid: string) => ["mina", "history", uuid] as const,
  historyPages: (uuid: string) => ["mina", "history", uuid, "pages"] as const,
  stats: (uuid: string) => ["mina", "stats", uuid] as const,
  rewards: () => ["mina", "rewards"] as const,
  ranking: () => ["mina", "ranking"] as const,
}

/**
 * - `loading`:   the session (or its access token) has not landed yet
 * - `signedOut`: no session
 * - `unlinked`:  signed in, but the account has no SmartRotom player
 * - `ready`:     player queries may run
 */
export type MinaAccountState = "loading" | "signedOut" | "unlinked" | "ready"

export interface MinaAccount {
  state: MinaAccountState
  /** The player uuid. Only non-null when `state === "ready"`. */
  uuid: string | null
  /** The browser reports no connection. Independent of `state`. */
  offline: boolean
}

export function useMinaAccount(): MinaAccount {
  const { data: session, status } = useSession()
  const uuid = useRotomUuid()
  const online = useOnline()

  let state: MinaAccountState
  if (status === "loading") state = "loading"
  else if (status !== "authenticated") state = "signedOut"
  else if (!uuid) state = "unlinked"
  // Signed in with a player but no Bearer yet: wait, never fire an anonymous request.
  else if (!session?.user?.accessToken) state = "loading"
  else state = "ready"

  return { state, uuid: state === "ready" ? uuid : null, offline: !online }
}

/** Energy is never cached as fresh: the countdown is computed from `dataUpdatedAt`. */
export function useMinaEnergy() {
  const { uuid } = useMinaAccount()
  return useQuery({
    queryKey: minaKeys.energy(uuid ?? ""),
    queryFn: () => orThrow(MinaService.getPlayerEnergy(uuid!)),
    enabled: Boolean(uuid),
    staleTime: 0,
  })
}

export function useMinaUnclaimed() {
  const { uuid } = useMinaAccount()
  return useQuery({
    queryKey: minaKeys.unclaimed(uuid ?? ""),
    queryFn: () => orThrow(MinaService.getUnclaimedRewards(uuid!)),
    enabled: Boolean(uuid),
  })
}

/** Every round the player has banked, unpaged: the Drops marks need all of them. */
export function useMinaHistory() {
  const { uuid } = useMinaAccount()
  return useQuery({
    queryKey: minaKeys.history(uuid ?? ""),
    queryFn: () => orThrow(MinaService.getPlayerHistory(uuid!)),
    enabled: Boolean(uuid),
  })
}

/**
 * The Historial list, a page at a time. Each request asks for one round more than is shown: an
 * 11th round means there is more, and the cursor is the id of the last round shown.
 */
export function useMinaHistoryPages() {
  const { uuid } = useMinaAccount()
  return useInfiniteQuery({
    queryKey: minaKeys.historyPages(uuid ?? ""),
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => orThrow(MinaService.getPlayerHistory(uuid!, { limit: HISTORY_PAGE_SIZE + 1, before: pageParam })),
    getNextPageParam: (last) => {
      const { hasMore, nextBefore } = pageRounds(last, HISTORY_PAGE_SIZE)
      return hasMore ? nextBefore : undefined
    },
    enabled: Boolean(uuid),
  })
}

export function useMinaStats() {
  const { uuid } = useMinaAccount()
  return useQuery({
    queryKey: minaKeys.stats(uuid ?? ""),
    queryFn: () => orThrow(MinaService.getPlayerStatistics(uuid!)),
    enabled: Boolean(uuid),
  })
}

/** The reward table. Public, and static between server releases. */
export function useMinaRewards() {
  return useQuery({
    queryKey: minaKeys.rewards(),
    queryFn: () => orThrow(MinaService.getAllRewards()),
    staleTime: 30 * 60_000,
  })
}

/** Top ranking. Public: never gated on the session. */
export function useMinaRanking() {
  return useQuery({
    queryKey: minaKeys.ranking(),
    queryFn: () => orThrow(MinaService.getPlayerRanking()),
  })
}
