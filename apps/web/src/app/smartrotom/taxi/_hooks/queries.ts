"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { MyTaxiTrips, TaxiQuote, TaxiStop } from "@boffmedia/shared"
import { rotomAuthedGETOrThrow, rotomAuthedPOSTOrThrow, rotomGETOrThrow, wingullGETOrThrow } from "@/services/boffAPI"
import { getMcUserData } from "@/services/mcef/mcefApi"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import type { Position, TaxiConfig, TripResult } from "../_types"

export const taxiKeys = {
  stops: ["taxi", "stops"] as const,
  position: ["taxi", "position"] as const,
  config: ["taxi", "config"] as const,
  balance: (uuid?: string) => ["taxi", "balance", uuid] as const,
  trips: ["taxi", "trips"] as const,
  quote: ["taxi", "quote"] as const,
}

/** The player's in-world position only moves while they play, so poll gently. */
const POSITION_POLL_MS = 5000

/**
 * The fare model and the account fares are paid into.
 *
 * The account id is read rather than hardcoded: it is a seeded row, so its id is whatever
 * the database assigned. `0` in particular is the virtual system account and can never hold
 * a fare.
 */
export function useTaxiConfig() {
  return useQuery({
    queryKey: taxiKeys.config,
    queryFn: () => rotomGETOrThrow<TaxiConfig>("/taxi/config"),
    staleTime: Infinity,
  })
}

/**
 * Every trip the signed-in player has taken, newest first. The server reads it off their own
 * StarBank accounts (`GET /taxi/trips/me`, no cap, no uuid to ask for), so Mis viajes, the
 * visited stops and the Atajos recents all come from one place instead of the web rebuilding
 * a history out of a movements list limited to the last 100 rows.
 */
export function useMyTrips(uuid?: string) {
  return useQuery({
    queryKey: [...taxiKeys.trips, uuid] as const,
    queryFn: () => rotomAuthedGETOrThrow<MyTaxiTrips>("/taxi/trips/me"),
    enabled: Boolean(uuid),
    staleTime: 15_000,
    retry: false,
  })
}

/**
 * What the server would charge for a trip to `stopId` right now, from the position it reads
 * itself (`GET /taxi/quote`): the ticket's lines and pay label. Fetched only while a payable
 * ticket is open (`enabled`), never on a timer — the key carries a 16-block bucket of the
 * player's last reading, so it re-prices when they really move and not on every position poll.
 * A failed quote is not an error the ticket shows: it falls back to the estimate, and the
 * charge is the server's regardless.
 */
export function useQuote(stopId: string | null, origin: Position | null, enabled: boolean) {
  const bucket = origin ? `${Math.floor(origin.x / 16)}:${Math.floor(origin.z / 16)}` : null
  return useQuery({
    queryKey: [...taxiKeys.quote, stopId, bucket] as const,
    queryFn: () => rotomAuthedGETOrThrow<TaxiQuote>(`/taxi/quote?stopId=${encodeURIComponent(stopId ?? "")}`),
    enabled: enabled && Boolean(stopId) && bucket != null,
    staleTime: 15_000,
    retry: false,
    // Keep the last price while the bucket changes for the SAME stop, so the lines do not flicker
    // back to the estimate on every step; never carry one stop's price to another.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[2] === stopId ? previous : undefined),
  })
}

/** The world's taxi stops. Static for a session — the server only changes them on restart. */
export function useStops() {
  return useQuery({
    queryKey: taxiKeys.stops,
    queryFn: async () => {
      const stops = await wingullGETOrThrow<TaxiStop[] | Record<string, TaxiStop>>("/taxi/stops")
      // The upstream game API has historically returned a map rather than an array.
      return (Array.isArray(stops) ? stops : Object.values(stops)) as TaxiStop[]
    },
    staleTime: Infinity,
  })
}

/**
 * Where the player is standing, from the Minecraft client bridge. It exists only inside
 * MCEF: in a plain browser the bridge answers 0,0, which would price every stop from the
 * middle of the sea — so there is no query at all, and `position` is `null`.
 */
export function usePlayerPosition() {
  const inGame = useIsMinecraft()
  const query = useQuery<Position>({
    queryKey: taxiKeys.position,
    queryFn: async () => {
      const res = await getMcUserData()
      if (res.status !== 200 || !res.data) throw new Error("no player position")
      return { x: Math.floor(res.data.x), z: Math.floor(res.data.z) }
    },
    enabled: inGame,
    refetchInterval: POSITION_POLL_MS,
    retry: false,
  })

  return { inGame, position: inGame ? (query.data ?? null) : null, isError: query.isError }
}

export function useBalance(uuid?: string) {
  return useQuery({
    queryKey: taxiKeys.balance(uuid),
    queryFn: async () => (await rotomGETOrThrow<{ balance: number }>(`/starbank/balance/${uuid}`)).balance,
    enabled: Boolean(uuid),
    staleTime: 15_000,
    retry: false,
  })
}

/**
 * Travel, then pay — one server-side call.
 *
 * Never transfer the fare here and *then* ask for the teleport: every ordinary
 * failure (logged out, stop deleted, no safe arrival) leaves the player charged and
 * standing where they were, with no refund path. `POST /smartrotom/taxi/trip`
 * teleports first and charges only on a confirmed arrival, so a failed trip costs
 * nothing.
 *
 * The price is not sent: the server recomputes it from the player's live position, which is
 * also what stops a crafted request from naming its own fare. What the page shows is an
 * estimate from the same formula.
 */
export function useTakeTrip(uuid?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ stopId }: { stopId: string }) => rotomAuthedPOSTOrThrow<TripResult>("/taxi/trip", { stopId }),
    onSuccess: () => {
      // The fare moved money and the trip is now in the history: the balance, the trips
      // (history, visited stops, recents) and the position are all stale.
      void qc.invalidateQueries({ queryKey: taxiKeys.balance(uuid) })
      void qc.invalidateQueries({ queryKey: taxiKeys.trips })
      // The Bonotaxi card moved with the trip, so every quote is stale.
      void qc.invalidateQueries({ queryKey: taxiKeys.quote })
      void qc.invalidateQueries({ queryKey: taxiKeys.position })
    },
  })
}
