"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import type { Region, TaxiTripView } from "@boffmedia/shared"
import { cn } from "@/lib/utils"
import { useSay } from "../_hooks/useSay"
import type { EnrichedStop, TaxiConfig } from "../_types"
import { absoluteDate, bonotaxiDiscount, isFreeRide, isGuest, miniProjection, missingStops, relativeDate, ridersPercent, ridersSurcharge, stats, visitedIds } from "../_utils/history"
import { stopName } from "../_utils/stops"
import { BONO_BOXES, type BonoState } from "../_utils/ticket"
import { Icon } from "./Icon"

export type TripsStatus = "loading" | "error" | "empty" | "ok"

interface MisViajesProps {
  status: TripsStatus
  /** Newest first, as `GET /taxi/trips/me` answers. */
  trips: TaxiTripView[]
  stops: EnrichedStop[]
  regions: Region[]
  cfg: TaxiConfig | null
  /** The Bonotaxi card; null when it could not be read. */
  bono: BonoState | null
  locale: string
  formatNumber: (n: number) => string
  formatMoney: (n: number) => string
  onRetry: () => void
  /** The empty state's way into Viajar. */
  onTravel: () => void
  /** Back to Viajar with this stop already picked. */
  onRepeat: (stopId: string) => void
}

const SKELETONS = 6
const PASSPORT_HREF = "/smartrotom/pasaporte"

/**
 * Mis viajes: the player's whole taxi history. Left, the readout (trips, blocks, yen, stops
 * visited); middle, every trip newest first; right, the selected trip's receipt and a small
 * map of the stops they have and have not been to.
 *
 * It decides nothing: the trips are the server's, the figures come from `_utils/history.ts`,
 * and an empty, loading or failed history says so instead of showing zeros as if they were data.
 */
export function MisViajes(props: MisViajesProps) {
  const { status, trips, stops, regions, cfg, bono, locale, formatNumber, formatMoney } = props
  const t = useTranslations("taxi.trips")
  const say = useSay()
  const [selId, setSelId] = useState<number | null>(null)

  const byId = useMemo(() => new Map(stops.map((s) => [s.id, s] as const)), [stops])
  const summary = useMemo(() => stats(trips, stops), [trips, stops])
  const visited = useMemo(() => visitedIds(trips), [trips])
  const missing = useMemo(() => missingStops(trips, stops), [trips, stops])
  const now = useMemo(() => Date.now(), [trips])

  const selected = trips.find((tr) => tr.id === selId) ?? trips[0] ?? null

  // ── the visited-stops map: one projection for the landmass and the pins ──────
  const mini = useMemo(() => {
    const proj = miniProjection(stops)
    if (!proj) return null
    const land = regions
      .filter((r) => r.points && r.points.length >= 3)
      .map((r) => `M${r.points.map((p) => `${proj.x(p.x).toFixed(1)} ${proj.z(p.z).toFixed(1)}`).join("L")}Z`)
      .join("")
    const pins = stops.map((s) => ({ stop: s, left: `${proj.x(s.x).toFixed(1)}%`, top: `${proj.z(s.z).toFixed(1)}%` }))
    return { land, pins }
  }, [stops, regions])

  const sinceText =
    summary.since != null
      ? new Date(summary.since).toLocaleDateString(locale, {
          day: "numeric",
          month: "short",
          ...(new Date(summary.since).getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" } : {}),
        })
      : null

  const nameOf = (stopId: string) => byId.get(stopId)?.name ?? stopName(stopId)
  const codeOf = (stopId: string) => byId.get(stopId)?.code ?? "—"
  const when = (tr: TaxiTripView) => {
    const ts = new Date(tr.createdAt).getTime()
    return { relative: say(relativeDate(ts, now)), absolute: absoluteDate(ts, locale) }
  }

  // ── loading, failed, empty: said plainly, never as zeros ────────────────────
  if (status !== "ok") {
    return (
      <main className="tx-body overflow-y-auto" aria-label={t("aria")}>
        <div className="mx-auto flex w-full max-w-md flex-col gap-3 p-5">
          {status === "loading" ? (
            <div className="tx-blk" role="status" aria-label={t("loading")}>
              <span className="tx-eyebrow">{t("loading")}</span>
              {Array.from({ length: SKELETONS }, (_, i) => (
                <div key={i} className="tx-skel" />
              ))}
            </div>
          ) : null}
          {status === "error" ? (
            <div className="tx-vacio tx-bad" role="alert">
              <b>{t("error.title")}</b>
              <span>{t("error.body")}</span>
              <button type="button" className="tx-btn" onClick={props.onRetry}>
                <Icon name="repeat" size={15} />
                {t("error.retry")}
              </button>
            </div>
          ) : null}
          {status === "empty" ? (
            <div className="tx-vacio">
              <b>{t("empty.title")}</b>
              <span>{t("empty.body")}</span>
              <button type="button" className="tx-btn" onClick={props.onTravel}>
                <Icon name="nav" size={15} />
                {t("empty.go")}
              </button>
            </div>
          ) : null}
        </div>
      </main>
    )
  }

  const readout = [
    { label: t("stats.trips"), value: formatNumber(summary.count) },
    { label: t("stats.distance"), value: t("stats.blocks", { n: formatNumber(summary.distance) }) },
    { label: t("stats.spent"), value: formatMoney(summary.spent) },
    { label: t("stats.visited"), value: t("stats.visitedValue", { n: summary.visited, total: summary.total }) },
  ]

  // The receipt is the fare split the way the ticket splits it: boarding, distance, the Bonotaxi
  // discount if there was one, then what was charged. A free trip has no ledger operation, so
  // its own trip number stands in for it.
  const cap = cfg?.bonotaxiCap
  const receiptLines = selected
    ? [
        ...(cfg
          ? [
              { label: t("receipt.flag"), value: formatMoney(cfg.minimumFare), strong: false },
              {
                label: t("receipt.distance", { dist: formatNumber(selected.distance), price: formatMoney(cfg.pricePerBlock) }),
                value: formatMoney(Math.max(0, selected.fullFare - cfg.minimumFare)),
                strong: false,
              },
            ]
          : []),
        ...(ridersSurcharge(selected, cap) > 0
          ? [
              {
                label: t("receipt.riders", { n: selected.riders, pct: ridersPercent(selected, cap) }),
                value: `+${formatMoney(ridersSurcharge(selected, cap))}`,
                strong: false,
              },
            ]
          : []),
        ...(bonotaxiDiscount(selected, cap) > 0
          ? [{ label: t("receipt.bonotaxi"), value: `−${formatMoney(bonotaxiDiscount(selected, cap))}`, strong: false, neg: true }]
          : []),
        ...(isGuest(selected) ? [{ label: t("receipt.guest"), value: `−${formatMoney(selected.fullFare)}`, strong: false, neg: true }] : []),
        { label: t("receipt.charged"), value: formatMoney(selected.charged), strong: true },
        selected.transactionId != null
          ? { label: t("receipt.operation"), value: String(selected.transactionId), strong: false }
          : { label: t("receipt.tripNo"), value: String(selected.id), strong: false },
      ]
    : []
  const selectedStop = selected ? byId.get(selected.stopId) : undefined
  const selectedWhen = selected ? when(selected) : null

  return (
    <main className="tx-body tx-body-viajes" aria-label={t("aria")}>
      <aside className="tx-vrail" aria-label={t("aria")}>
        <div className="tx-lectura">
          <div className="tx-stats">
            {readout.map((r) => (
              <div key={r.label} className="tx-stat">
                <span className="tx-stat-l">{r.label}</span>
                <b className="tx-stat-n">{r.value}</b>
              </div>
            ))}
          </div>
          {sinceText ? <p className="tx-stats-p">{t("since", { date: sinceText })}</p> : null}
        </div>
        {bono ? (
          <section className="tx-bono" aria-label={t("bono.aria")}>
            <div className="tx-bono-h">
              <h2>{t("bono.title")}</h2>
              <span>{t("bono.sub", { n: bono.sealed })}</span>
            </div>
            <div className="tx-bono-grid" aria-hidden="true">
              {Array.from({ length: BONO_BOXES }, (_, i) => (
                <span key={i} className={cn("tx-bono-c", i < bono.sealed && "tx-hecho")}>
                  {i + 1}
                </span>
              ))}
              <span className="tx-bono-c tx-gratis">{t("bono.free")}</span>
            </div>
            <p className="tx-bono-p">
              {bono.freeNext
                ? t("bono.next", { cap: cfg ? formatMoney(cfg.bonotaxiCap) : "" })
                : t("bono.missing", { n: BONO_BOXES - bono.sealed, cap: cfg ? formatMoney(cfg.bonotaxiCap) : "" })}
            </p>
          </section>
        ) : null}
        <div className="tx-vlinks">
          <Link className="tx-lnk" href={PASSPORT_HREF}>
            {t("visited.passport")}
            <Icon name="ext" size={13} />
          </Link>
        </div>
      </aside>

      <section className="tx-hist" aria-label={t("history.aria")}>
        <div className="tx-hist-head">
          <h2 className="tx-eyebrow">{t("history.title")}</h2>
        </div>
        <div className="tx-hist-cols" aria-hidden="true">
          <span>{t("history.colStop")}</span>
          <span>{t("history.colWhen")}</span>
          <span>{t("history.colDistance")}</span>
          <span>{t("history.colFare")}</span>
        </div>
        <div className="tx-hist-list" role="list">
          {trips.map((tr) => {
            const on = selected?.id === tr.id
            const w = when(tr)
            const stop = byId.get(tr.stopId)
            return (
              <div key={tr.id} className={cn("tx-hrow", on && "tx-on", (isFreeRide(tr) || isGuest(tr)) && "tx-gratis")} role="listitem">
                <button type="button" className="tx-hrow-main" aria-pressed={on} onClick={() => setSelId(tr.id)}>
                  <span className="tx-code">{codeOf(tr.stopId)}</span>
                  <span className="tx-hrow-t">
                    <b>{tr.riders > 0 ? t("history.withRiders", { name: nameOf(tr.stopId), n: tr.riders }) : nameOf(tr.stopId)}</b>
                    <span>{t("history.when", w)}</span>
                  </span>
                  <span className="tx-hrow-d">{t("stats.blocks", { n: formatNumber(tr.distance) })}</span>
                  <span className="tx-hrow-p">{isGuest(tr) ? t("history.guest") : isFreeRide(tr) ? t("history.free") : formatMoney(tr.charged)}</span>
                </button>
                <div className="tx-hrow-more">
                  <span>
                    {tr.transactionId != null
                      ? t("history.detail", { op: tr.transactionId, dist: formatNumber(tr.distance) })
                      : t("history.detailTrip", { id: tr.id, dist: formatNumber(tr.distance) })}
                  </span>
                  <button
                    type="button"
                    className="tx-btn"
                    disabled={!stop}
                    aria-label={t("history.repeatAria", { name: nameOf(tr.stopId) })}
                    onClick={() => props.onRepeat(tr.stopId)}
                  >
                    {t("history.repeat")}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <aside className="tx-side" aria-label={t("side")}>
        {selected && selectedWhen ? (
          <div className="tx-tk-paper tx-recibo">
            <div className="tx-tk-head">
              <span className="tx-code">{codeOf(selected.stopId)}</span>
              <div className="tx-tk-head-t">
                <span className="tx-tk-kicker">{t("receipt.kicker")}</span>
                <h2 className="tx-tk-title">{nameOf(selected.stopId)}</h2>
                <span className="tx-tk-sub">{t("receipt.when", selectedWhen)}</span>
              </div>
            </div>
            <div className="tx-tk-detail">
              <div className="tx-lines">
                {receiptLines.map((l) => (
                  <div key={l.label} className={cn("tx-ln", l.strong && "tx-fuerte", "neg" in l && l.neg && "tx-neg")}>
                    <span>{l.label}</span>
                    <b>{l.value}</b>
                  </div>
                ))}
              </div>
            </div>
            <div className="tx-tk-foot">
              <div className="tx-acts">
                <button type="button" className="tx-act tx-pri" disabled={!selectedStop} onClick={() => props.onRepeat(selected.stopId)}>
                  {t("receipt.repeat")}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <section className="tx-visit">
          <div className="tx-list-head">
            <h2 className="tx-eyebrow">{t("visited.title")}</h2>
            <span className="tx-list-sub">{t("visited.sub", { n: summary.visited, total: summary.total })}</span>
          </div>
          {mini ? (
            <div className="tx-mini">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <path className="tx-m-land" d={mini.land || "M0 0"} />
              </svg>
              {mini.pins.map(({ stop, left, top }) => {
                const done = visited.has(stop.id)
                const title = t(done ? "visited.pinDone" : "visited.pinTodo", { name: stop.name })
                return (
                  <button
                    key={stop.id}
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    className={cn("tx-mini-pin", done && "tx-hecho")}
                    style={{ left, top }}
                    title={title}
                    onClick={() => props.onRepeat(stop.id)}
                  >
                    {stop.code}
                  </button>
                )
              })}
            </div>
          ) : null}
          <p className="tx-visit-p">
            {missing.length ? t("visited.missing", { names: missing.map((s) => s.name).join(", ") }) : t("visited.all")}
          </p>
        </section>
      </aside>
    </main>
  )
}
