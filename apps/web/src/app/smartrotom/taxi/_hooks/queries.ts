"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { MyTaxiTrips, TaxiInvitation, TaxiNearby, TaxiQuote, TaxiStop } from "@boffmedia/shared"
import { rotomAuthedDELETEOrThrow, rotomAuthedGETOrThrow, rotomAuthedPOSTOrThrow, rotomGETOrThrow, wingullGETOrThrow } from "@/services/boffAPI"
import type { Position, TaxiConfig, TripResult } from "../_types"
import type { HuntSource } from "../_utils/events"

export const taxiKeys = {
  stops: ["taxi", "stops"] as const,
  position: ["taxi", "position"] as const,
  status: ["taxi", "status"] as const,
  config: ["taxi", "config"] as const,
  balance: (uuid?: string) => ["taxi", "balance", uuid] as const,
  trips: ["taxi", "trips"] as const,
  quote: ["taxi", "quote"] as const,
  hunts: ["taxi", "hunts"] as const,
  nearby: ["taxi", "nearby"] as const,
  invitations: ["taxi", "invitations"] as const,
}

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
 * With `originStopId` it is Consulta's price: stop to stop, no position and no Bonotaxi.
 * A failed quote is not an error the ticket shows: it falls back to the estimate, and the
 * charge is the server's regardless.
 */
export function useQuote(
  stopId: string | null,
  origin: Position | null,
  enabled: boolean,
  originStopId: string | null = null,
  riders = 0,
) {
  // Consulta (`originStopId`): priced from a chosen stop, so the key follows the stop, not a position.
  const bucket = originStopId ? `o:${originStopId}` : origin ? `${Math.floor(origin.x / 16)}:${Math.floor(origin.z / 16)}` : null
  return useQuery({
    // The accepted riders are part of the price, so a change in them is a different quote.
    queryKey: [...taxiKeys.quote, stopId, bucket, riders] as const,
    queryFn: () =>
      rotomAuthedGETOrThrow<TaxiQuote>(
        `/taxi/quote?stopId=${encodeURIComponent(stopId ?? "")}${originStopId ? `&originStopId=${encodeURIComponent(originStopId)}` : ""}`,
      ),
    enabled: enabled && Boolean(stopId) && bucket != null,
    staleTime: 15_000,
    retry: false,
    // Keep the last price while the bucket changes for the SAME stop, so the lines do not flicker
    // back to the estimate on every step; never carry one stop's price to another.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === stopId && previousQuery.queryKey[4] === riders ? previous : undefined,
  })
}

/**
 * The hunts running right now (`GET /gobierno/eventos`, public). Refreshed every minute so the
 * «termina en» counts stay true. A failure only hides the events: Taxi never waits on them,
 * so there is no retry and nothing shows an error.
 */
export function useLiveHunts() {
  return useQuery({
    queryKey: taxiKeys.hunts,
    queryFn: () => rotomGETOrThrow<HuntSource[]>("/gobierno/eventos?type=caza&status=live"),
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: false,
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
    mutationFn: ({ stopId, riders }: { stopId: string; riders?: string[] }) =>
      rotomAuthedPOSTOrThrow<TripResult>("/taxi/trip", riders?.length ? { stopId, riders } : { stopId }),
    onSuccess: () => {
      // The fare moved money and the trip is now in the history: the balance, the trips
      // (history, visited stops, recents) and the position are all stale.
      void qc.invalidateQueries({ queryKey: taxiKeys.balance(uuid) })
      void qc.invalidateQueries({ queryKey: taxiKeys.trips })
      // The Bonotaxi card moved with the trip, so every quote is stale.
      void qc.invalidateQueries({ queryKey: taxiKeys.quote })
      void qc.invalidateQueries({ queryKey: taxiKeys.position })
      void qc.invalidateQueries({ queryKey: taxiKeys.status })
      void qc.invalidateQueries({ queryKey: taxiKeys.invitations })
    },
  })
}

/**
 * Who is standing near the player, for the Acompañantes block (`GET /taxi/nearby`). Asked for
 * only while a payable ticket is open in the game or a browser with the player online, and
 * refreshed every few seconds so «A N b de ti» follows people walking. `available: false`
 * (an older game server) hides the block, so a failure is not an error the ticket shows.
 */
export function useNearby(enabled: boolean) {
  return useQuery({
    queryKey: taxiKeys.nearby,
    queryFn: () => rotomAuthedGETOrThrow<TaxiNearby>("/taxi/nearby"),
    enabled,
    refetchInterval: 5_000,
    staleTime: 3_000,
    retry: false,
  })
}

/**
 * The invitations the player sent or received (`GET /taxi/invitations/me`). The server keeps
 * them in memory for 30 s, so this polls every 3 s for as long as Taxi is open and does not
 * run in a background tab; with Taxi closed an invitation can only lapse.
 */
export function useMyInvitations(uuid?: string) {
  return useQuery({
    queryKey: [...taxiKeys.invitations, uuid] as const,
    queryFn: () => rotomAuthedGETOrThrow<TaxiInvitation[]>("/taxi/invitations/me"),
    enabled: Boolean(uuid),
    refetchInterval: 3_000,
    staleTime: 0,
    retry: false,
  })
}

/** Invite a nearby player to ride along to `stopId`. */
export function useInviteRider() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ stopId, riderUuid }: { stopId: string; riderUuid: string }) =>
      rotomAuthedPOSTOrThrow<TaxiInvitation>("/taxi/invitations", { stopId, riderUuid }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: taxiKeys.invitations })
      void qc.invalidateQueries({ queryKey: taxiKeys.nearby })
    },
  })
}

/** Take an invitation back («Quitar»). Withdrawing one that is already over is not an error. */
export function useWithdrawInvitation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => rotomAuthedDELETEOrThrow<void>(`/taxi/invitations/${id}`),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: taxiKeys.invitations })
      void qc.invalidateQueries({ queryKey: taxiKeys.quote })
    },
  })
}

/** The invited rider's answer: «Subir» or «No, gracias». */
export function useRespondInvitation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      rotomAuthedPOSTOrThrow<TaxiInvitation>(`/taxi/invitations/${id}/respond`, { accept }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: taxiKeys.invitations })
    },
  })
}
