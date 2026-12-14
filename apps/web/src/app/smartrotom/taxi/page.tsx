"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import type { TaxiInvitation, TaxiStop } from "@boffmedia/shared"
import { formatNumber } from "@boffmedia/ui/format"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useRegions } from "../_hooks/useRegions"
import { Header, type Screen } from "./_components/Header"
import { MisViajes, type TripsStatus } from "./_components/MisViajes"
import { StopsRail, type RailStatus } from "./_components/StopsRail"
import { Ticket } from "./_components/Ticket"
import { TaxiMap, type MapLayers } from "./_components/map/TaxiMap"
import {
  useBalance,
  useInviteRider,
  useLiveHunts,
  useMyInvitations,
  useMyTrips,
  useNearby,
  useQuote,
  useRespondInvitation,
  useStops,
  useTaxiConfig,
  useWithdrawInvitation,
} from "./_hooks/queries"
import { useEnrichedStops } from "./_hooks/useEnrichedStops"
import { useFavorites } from "./_hooks/useFavorites"
import { usePosition } from "./_hooks/usePosition"
import { useSay } from "./_hooks/useSay"
import { useTrip } from "./_hooks/useTrip"
import { attachEvents, type HuntSource } from "./_utils/events"
import { recentStopIds, visitedIds } from "./_utils/history"
import { FILTER_ALL, FILTER_REACH, filterStops, withEvents, type StopFilter, type StopSort } from "./_utils/stops"
import { lampOf, ticketModel, type InviteView, type OriginOption, type RiderRow, type TicketAct } from "./_utils/ticket"

/** How long to wait before moving focus, so the element it lands on has rendered. */
const FOCUS_DELAY_MS = 60
const SHORTCUT_RECENTS = 6
const NO_STOPS: TaxiStop[] = []
const NO_HUNTS: HuntSource[] = []
const NO_INVITATIONS: TaxiInvitation[] = []

/**
 * Taxi — «Mostrador»: a list of stops, a map and a ticket. Pick a stop and the ticket says
 * what it costs; press twice to travel; the receipt says what was charged.
 *
 * Nothing here decides a price. The estimate comes from the fare model the server serves
 * (`GET /taxi/config`) applied to the position the game reported, and the charge is the
 * server's own — the ticket reads back what happened.
 */
export default function TaxiPage() {
  const t = useTranslations("taxi")
  const locale = useLocale()
  const uuid = useRotomUuid() ?? undefined
  const say = useSay()

  const stopsQuery = useStops()
  const regionsQuery = useRegions()
  const configQuery = useTaxiConfig()
  const balanceQuery = useBalance(uuid)
  const tripsQuery = useMyTrips(uuid)
  const huntsQuery = useLiveHunts()
  const live = usePosition(uuid)
  const { favorites, toggle: toggleFavorite } = useFavorites()
  const trip = useTrip(uuid)
  const invitationsQuery = useMyInvitations(uuid)
  const inviteRider = useInviteRider()
  const withdrawInvitation = useWithdrawInvitation()
  const respondInvitation = useRespondInvitation()

  const [selId, setSelId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<StopFilter>(FILTER_ALL)
  const [sort, setSort] = useState<StopSort>("near")
  const [screen, setScreen] = useState<Screen>("viajar")
  const [layers, setLayers] = useState<MapLayers>({ rings: true, reach: true, events: true, visited: false })
  const [desglose, setDesglose] = useState(false)
  // Invitations I received and already closed on my ticket (a receipt read, a «no, gracias»).
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set())
  // Consulta: the stop the fares are measured from, once the player has chosen one.
  const [originPick, setOriginPick] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cfg = configQuery.data ?? null
  const balance = balanceQuery.data ?? null

  // Consulta (logged in, not in Teras right now): no position exists, so the fares are measured
  // from a stop — the spawn unless the player picked another, else the first one.
  const consulta = live.mode === "offline"
  const rawStops = stopsQuery.data ?? NO_STOPS
  const originStop = useMemo(
    () => (consulta ? (rawStops.find((s) => s.id === originPick) ?? rawStops.find((s) => s.id === "spawn") ?? rawStops[0] ?? null) : null),
    [consulta, rawStops, originPick],
  )
  const origin = useMemo(
    () => (consulta ? (originStop ? { x: originStop.x, z: originStop.z } : null) : live.origin),
    [consulta, originStop, live.origin],
  )
  const enrichedBase = useEnrichedStops(rawStops, origin, regionsQuery.data ?? [], cfg, balance)
  // Live hunts, each beside its nearest stop. `dataUpdatedAt` stands for «now»: the query refreshes every
  // minute, which is also how often a «termina en» count or an expiry can change.
  const events = useMemo(
    () => attachEvents(huntsQuery.data ?? NO_HUNTS, rawStops, huntsQuery.dataUpdatedAt),
    [huntsQuery.data, huntsQuery.dataUpdatedAt, rawStops],
  )
  const enriched = useMemo(() => withEvents(enrichedBase, events), [enrichedBase, events])
  // «Estás aquí» is about the player, who is not on the map in Consulta; the origin stop itself is not a destination.
  const stops = useMemo(
    () => (consulta ? enriched.filter((s) => s.id !== originStop?.id).map((s) => (s.here ? { ...s, here: false } : s)) : enriched),
    [consulta, enriched, originStop],
  )
  const selected = useMemo(() => stops.find((s) => s.id === selId) ?? null, [stops, selId])
  const origins = useMemo<OriginOption[]>(() => (consulta ? enriched.map((s) => ({ id: s.id, code: s.code, name: s.name })) : []), [consulta, enriched])
  const originEnriched = consulta ? (enriched.find((s) => s.id === originStop?.id) ?? null) : null

  const status: RailStatus = stopsQuery.isLoading ? "loading" : stopsQuery.isError ? "error" : stops.length === 0 ? "empty" : "ok"
  const travelling = trip.phase === "travelling"

  // ── invitations: the ones I sent for this stop, and the one somebody sent me ─────────────
  const invitations = invitationsQuery.data ?? NO_INVITATIONS
  const mine = useMemo(
    () => invitations.filter((i) => i.callerUuid === uuid && i.stopId === selId && (i.status === "pending" || i.status === "accepted" || i.status === "declined")),
    [invitations, uuid, selId],
  )
  const aboard = useMemo(() => mine.filter((i) => i.status === "accepted").map((i) => i.riderUuid), [mine])
  const aboardKey = aboard.join(",")
  const received = useMemo(
    () => invitations.find((i) => i.riderUuid === uuid && !dismissed.has(i.id) && (i.status === "pending" || i.status === "accepted" || i.status === "done")) ?? null,
    [invitations, uuid, dismissed],
  )
  // The stop an invitation points at; an invitation to a stop that no longer exists is ignored.
  const receivedStop = useMemo(() => (received ? (stops.find((s) => s.id === received.stopId) ?? null) : null), [received, stops])
  const invite = useMemo<InviteView | null>(
    () =>
      received && receivedStop && trip.phase === "idle"
        ? {
            id: received.id,
            callerName: received.callerName,
            stopId: received.stopId,
            status: received.status === "done" ? "done" : received.status === "accepted" ? "accepted" : "pending",
            outcome: received.outcome,
          }
        : null,
    [received, receivedStop, trip.phase],
  )

  // ── formatting, in the viewer's locale ─────────────────────────────────────
  const formatNum = useCallback(
    (n: number) =>
      Number.isInteger(n) ? formatNumber(n, locale) : n.toLocaleString(locale, { maximumFractionDigits: 2 }),
    [locale],
  )
  const formatMoney = useCallback((n: number) => `${formatNum(n)} ¥`, [formatNum])
  const formatAt = useCallback(
    (ts: number) => {
      const d = new Date(ts)
      const date = d.toLocaleDateString(locale, { day: "numeric", month: "short" })
      const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false })
      return `${date} · ${time}`
    },
    [locale],
  )

  // ── the list ───────────────────────────────────────────────────────────────
  const effectiveFilter = filter === FILTER_REACH && balance == null ? FILTER_ALL : filter
  const listed = useMemo(
    () => filterStops({ stops, query, filter: effectiveFilter, sort }),
    [stops, query, effectiveFilter, sort],
  )
  const myTrips = useMemo(() => tripsQuery.data?.trips ?? [], [tripsQuery.data])
  const bono = tripsQuery.data?.bono ?? null
  const recents = useMemo(() => recentStopIds(myTrips, SHORTCUT_RECENTS), [myTrips])
  const visited = useMemo(() => visitedIds(myTrips), [myTrips])
  const tripsStatus: TripsStatus = tripsQuery.isError
    ? "error"
    : !tripsQuery.data
      ? "loading"
      : myTrips.length === 0
        ? "empty"
        : "ok"

  // ── focus ──────────────────────────────────────────────────────────────────
  const focusSoon = useCallback((selector: string) => {
    if (focusTimer.current) clearTimeout(focusTimer.current)
    focusTimer.current = setTimeout(() => {
      document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
    }, FOCUS_DELAY_MS)
  }, [])
  useEffect(
    () => () => {
      if (focusTimer.current) clearTimeout(focusTimer.current)
    },
    [],
  )

  // Picking a stop, or the trip changing state, lands focus on the ticket heading: a screen
  // reader user hears what the ticket now says, and a keyboard user is one Tab from the pay button.
  useEffect(() => {
    if (trip.phase !== "idle") focusSoon("[data-tx-title]")
  }, [trip.phase, focusSoon])
  // Arming keeps focus on the button, so the next press is where the hand already is.
  useEffect(() => {
    if (trip.armed) focusSoon("[data-tx-pay]")
  }, [trip.armed, focusSoon])

  // Invitations I sent for a stop I am leaving are taken back, so nobody is left aboard a trip I will not take.
  const withdrawMutate = withdrawInvitation.mutate
  const releaseRiders = useCallback(
    (keepStop: string | null) => {
      for (const i of invitations) {
        if (i.callerUuid === uuid && (i.status === "pending" || i.status === "accepted") && i.stopId !== keepStop) withdrawMutate(i.id)
      }
    },
    [invitations, uuid, withdrawMutate],
  )

  const pick = useCallback(
    (id: string) => {
      if (travelling) return
      trip.reset()
      releaseRiders(id)
      setSelId(id)
      focusSoon("[data-tx-title]")
    },
    [travelling, trip, releaseRiders, focusSoon],
  )

  const close = useCallback(() => {
    if (travelling) return
    const prev = selId
    trip.reset()
    releaseRiders(null)
    setSelId(null)
    setDesglose(false)
    focusSoon(prev ? `[data-tx-stop="${prev}"]` : 'input[type="search"]')
  }, [travelling, selId, trip, releaseRiders, focusSoon])

  // ── the ticket ─────────────────────────────────────────────────────────────
  // The server's own price, asked for only while a payable ticket is open.
  const quoteQuery = useQuote(
    selId,
    origin,
    Boolean(selected) && !selected?.here && origin != null && !live.stale && cfg != null && trip.phase === "idle",
    originStop?.id ?? null,
    aboard.length,
  )

  // ── Acompañantes: only on a payable ticket, in the game or a browser with the player online ──
  const groupOpen = Boolean(selected) && !selected?.here && live.mode !== "offline" && !live.inDungeonRun && trip.phase === "idle" && !invite
  const nearbyQuery = useNearby(groupOpen)
  const riderRows = useMemo<RiderRow[] | null>(() => {
    const nearby = nearbyQuery.data
    if (!groupOpen || !nearby?.available) return null
    return nearby.riders.map((r) => {
      const sent = mine.find((i) => i.riderUuid === r.uuid)
      return {
        uuid: r.uuid,
        name: r.name,
        distance: r.distance,
        canInvite: r.canInvite,
        state: sent?.status === "pending" ? "pending" : sent?.status === "accepted" ? "aboard" : sent?.status === "declined" ? "declined" : "idle",
        invitationId: sent && (sent.status === "pending" || sent.status === "accepted") ? sent.id : null,
      }
    })
  }, [groupOpen, nearbyQuery.data, mine])

  // The price changes with who is aboard: whatever was armed was armed for another total.
  const armedRef = useRef(trip.armed)
  armedRef.current = trip.armed
  const tripReset = trip.reset
  useEffect(() => {
    if (armedRef.current) tripReset()
  }, [aboardKey, tripReset])
  const model = useMemo(
    () =>
      ticketModel({
        stop: invite ? receivedStop : selected,
        cfg,
        quote: selected && trip.phase === "idle" ? (quoteQuery.data ?? null) : null,
        bono,
        balance,
        mode: live.mode,
        stale: live.stale,
        inDungeonRun: live.inDungeonRun,
        riders: riderRows,
        ridersAboard: aboard.length,
        invite,
        origins,
        originId: originStop?.id ?? null,
        origin,
        phase: trip.phase,
        armed: trip.armed,
        armViaKeyboard: trip.armViaKeyboard,
        receipt: trip.receipt,
        rejectionCode: trip.rejectionCode,
        fmt: formatNum,
        formatAt,
      }),
    [selected, receivedStop, invite, riderRows, aboard.length, cfg, quoteQuery.data, bono, balance, live.mode, live.stale, live.inDungeonRun, origins, originStop, origin, trip.phase, trip.armed, trip.armViaKeyboard, trip.receipt, trip.rejectionCode, formatNum, formatAt],
  )

  const onAct = (id: TicketAct) => {
    if (invite && (id === "board" || id === "decline")) {
      respondInvitation.mutate({ id: invite.id, accept: id === "board" })
      // «No, gracias» closes the ticket at once; «Subir» waits for the caller on the same one.
      if (id === "decline") setDismissed((d) => new Set(d).add(invite.id))
    } else if (invite && (id === "new" || id === "other")) setDismissed((d) => new Set(d).add(invite.id))
    else if (id === "retry") trip.reset()
    else if (id === "trips") setScreen("viajes")
    else close()
  }

  const inviteMutate = inviteRider.mutate
  const onInvite = useCallback(
    (riderUuid: string) => {
      if (selId) inviteMutate({ stopId: selId, riderUuid })
    },
    [selId, inviteMutate],
  )

  // Consulta: measure from another stop. A destination equal to the new origin would be a zero-block trip, so it is dropped.
  const onOrigin = useCallback(
    (id: string) => {
      setOriginPick(id)
      if (id === selId) {
        trip.reset()
        setSelId(null)
        setDesglose(false)
      }
    },
    [selId, trip],
  )

  // «Repetir»: back to Viajar with the stop already picked, and focus on the ticket heading.
  const repeat = useCallback(
    (id: string) => {
      setScreen("viajar")
      pick(id)
    },
    [pick],
  )

  const lamp = lampOf({ mode: live.mode, travelling, inDungeonRun: live.inDungeonRun, stale: live.stale, ageMs: live.ageMs })
  const withTicket = Boolean(selId) || trip.phase !== "idle" || Boolean(invite)
  const classes = ["tx-in", withTicket && "tx-con-ticket", desglose && "tx-open-desglose"].filter(Boolean).join(" ")

  return (
    <div className={classes}>
      <p className="sr-only" role="status" aria-live="polite">
        {say(model.announce)}
      </p>
      <Header
        lamp={lamp}
        balanceText={balance != null ? formatMoney(balance) : null}
        bono={bono}
        screen={screen}
        onScreen={setScreen}
        tripsDisabled={travelling}
      />
      {screen === "viajes" ? (
        <MisViajes
          status={tripsStatus}
          trips={myTrips}
          stops={stops}
          regions={regionsQuery.data ?? []}
          cfg={cfg}
          bono={bono}
          locale={locale}
          formatNumber={formatNum}
          formatMoney={formatMoney}
          onRetry={() => void tripsQuery.refetch()}
          onTravel={() => setScreen("viajar")}
          onRepeat={repeat}
        />
      ) : (
        <main className="tx-body tx-body-viajar" aria-label={t("header.title")}>
          <StopsRail
            status={status}
            stops={stops}
            listed={listed}
            query={query}
            onQuery={setQuery}
            filter={effectiveFilter}
            onFilter={setFilter}
            sort={sort}
            onSort={setSort}
            selectedId={selId}
            onPick={pick}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            recents={recents}
            balance={balance}
            formatNumber={formatNum}
            formatMoney={formatMoney}
            onRetry={() => void stopsQuery.refetch()}
            searchRef={searchRef}
            consultaFrom={originEnriched?.name ?? null}
            events={events}
          />
          <TaxiMap
            status={status}
            stops={stops}
            regions={regionsQuery.data ?? []}
            origin={origin}
            originCode={originEnriched?.code ?? null}
            cfg={cfg}
            balance={balance}
            selected={selected}
            phase={trip.phase}
            layers={layers}
            onLayers={setLayers}
            onPick={pick}
            visited={visited}
            events={events}
            formatMoney={formatMoney}
            formatNumber={formatNum}
          />
          <Ticket
            model={model}
            isFavorite={Boolean(selId) && favorites.includes(selId ?? "")}
            onToggleFavorite={toggleFavorite}
            desglose={desglose}
            onToggleDesglose={() => setDesglose((d) => !d)}
            onClose={close}
            onPay={(viaKeyboard) => selId && trip.press(selId, viaKeyboard, aboard)}
            onPayBlur={trip.blur}
            onAct={onAct}
            onOrigin={onOrigin}
            onInvite={onInvite}
            onWithdraw={withdrawMutate}
          />
        </main>
      )}
    </div>
  )
}
