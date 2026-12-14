"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { formatNumber } from "@boffmedia/ui/format"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useRegions } from "../_hooks/useRegions"
import { Header, type Lamp, type Screen } from "./_components/Header"
import { MisViajes, type TripsStatus } from "./_components/MisViajes"
import { StopsRail, type RailStatus } from "./_components/StopsRail"
import { Ticket } from "./_components/Ticket"
import { TaxiMap, type MapLayers } from "./_components/map/TaxiMap"
import { useBalance, useMyTrips, usePlayerPosition, useQuote, useStops, useTaxiConfig } from "./_hooks/queries"
import { useEnrichedStops } from "./_hooks/useEnrichedStops"
import { useFavorites } from "./_hooks/useFavorites"
import { useSay } from "./_hooks/useSay"
import { useTrip } from "./_hooks/useTrip"
import { recentStopIds, visitedIds } from "./_utils/history"
import { FILTER_ALL, FILTER_REACH, filterStops, type StopFilter, type StopSort } from "./_utils/stops"
import { ticketModel } from "./_utils/ticket"

/** How long to wait before moving focus, so the element it lands on has rendered. */
const FOCUS_DELAY_MS = 60
const SHORTCUT_RECENTS = 6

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
  const { inGame, position: origin } = usePlayerPosition()
  const { favorites, toggle: toggleFavorite } = useFavorites()
  const trip = useTrip(uuid)

  const [selId, setSelId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<StopFilter>(FILTER_ALL)
  const [sort, setSort] = useState<StopSort>("near")
  const [screen, setScreen] = useState<Screen>("viajar")
  const [layers, setLayers] = useState<MapLayers>({ rings: true, reach: true, visited: false })
  const [desglose, setDesglose] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cfg = configQuery.data ?? null
  const balance = balanceQuery.data ?? null
  const stops = useEnrichedStops(stopsQuery.data ?? [], origin, regionsQuery.data ?? [], cfg, balance)
  const selected = useMemo(() => stops.find((s) => s.id === selId) ?? null, [stops, selId])

  const status: RailStatus = stopsQuery.isLoading ? "loading" : stopsQuery.isError ? "error" : stops.length === 0 ? "empty" : "ok"
  const travelling = trip.phase === "travelling"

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

  const pick = useCallback(
    (id: string) => {
      if (travelling) return
      trip.reset()
      setSelId(id)
      focusSoon("[data-tx-title]")
    },
    [travelling, trip, focusSoon],
  )

  const close = useCallback(() => {
    if (travelling) return
    const prev = selId
    trip.reset()
    setSelId(null)
    setDesglose(false)
    focusSoon(prev ? `[data-tx-stop="${prev}"]` : 'input[type="search"]')
  }, [travelling, selId, trip, focusSoon])

  // ── the ticket ─────────────────────────────────────────────────────────────
  // The server's own price, asked for only while a payable ticket is open.
  const quoteQuery = useQuote(
    selId,
    origin,
    Boolean(selected) && !selected?.here && inGame && cfg != null && trip.phase === "idle",
  )
  const model = useMemo(
    () =>
      ticketModel({
        stop: selected,
        cfg,
        quote: selected && trip.phase === "idle" ? (quoteQuery.data ?? null) : null,
        bono,
        balance,
        inGame,
        origin,
        phase: trip.phase,
        armed: trip.armed,
        armViaKeyboard: trip.armViaKeyboard,
        receipt: trip.receipt,
        rejectionCode: trip.rejectionCode,
        fmt: formatNum,
        formatAt,
      }),
    [selected, cfg, quoteQuery.data, bono, balance, inGame, origin, trip.phase, trip.armed, trip.armViaKeyboard, trip.receipt, trip.rejectionCode, formatNum, formatAt],
  )

  const onAct = (id: "new" | "retry" | "other" | "trips") => {
    if (id === "retry") trip.reset()
    else if (id === "trips") setScreen("viajes")
    else close()
  }

  // «Repetir»: back to Viajar with the stop already picked, and focus on the ticket heading.
  const repeat = useCallback(
    (id: string) => {
      setScreen("viajar")
      pick(id)
    },
    [pick],
  )

  const lamp: Lamp = travelling ? "busy" : inGame ? "free" : "out"
  const withTicket = Boolean(selId) || trip.phase !== "idle"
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
          />
          <TaxiMap
            status={status}
            stops={stops}
            regions={regionsQuery.data ?? []}
            origin={origin}
            cfg={cfg}
            balance={balance}
            selected={selected}
            phase={trip.phase}
            layers={layers}
            onLayers={setLayers}
            onPick={pick}
            visited={visited}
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
            onPay={(viaKeyboard) => selId && trip.press(selId, viaKeyboard)}
            onPayBlur={trip.blur}
            onAct={onAct}
          />
        </main>
      )}
    </div>
  )
}
