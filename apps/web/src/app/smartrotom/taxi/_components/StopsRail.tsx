"use client"

import { useMemo, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { EnrichedStop } from "../_types"
import { endsMsg, type StopEvent } from "../_utils/events"
import { FILTER_ALL, FILTER_REACH, regionCounts, type StopFilter, type StopSort } from "../_utils/stops"
import { useSay } from "../_hooks/useSay"
import { Icon } from "./Icon"

export type RailStatus = "loading" | "error" | "empty" | "ok"

interface StopsRailProps {
  status: RailStatus
  /** Every stop, for the chip counts and the shortcuts. */
  stops: EnrichedStop[]
  /** What the list shows: searched, filtered and sorted. */
  listed: EnrichedStop[]
  query: string
  onQuery: (q: string) => void
  filter: StopFilter
  onFilter: (f: StopFilter) => void
  sort: StopSort
  onSort: (s: StopSort) => void
  selectedId: string | null
  onPick: (id: string) => void
  favorites: string[]
  onToggleFavorite: (id: string) => void
  /** Most recent distinct destinations, newest first. */
  recents: string[]
  /** The balance, or null with no account: «A tu alcance» and «faltan N ¥» need it. */
  balance: number | null
  formatNumber: (n: number) => string
  formatMoney: (n: number) => string
  onRetry: () => void
  searchRef: React.RefObject<HTMLInputElement | null>
  /** Consulta: the name of the stop the fares are measured from; null when the player is the origin. */
  consultaFrom: string | null
  /** Live hunts beside a stop, the one closing first first. */
  events: StopEvent[]
}

const SHORTCUTS = 6
const SKELETONS = 7

/** The left panel: search, filters, shortcuts and the list of stops. */
export function StopsRail(props: StopsRailProps) {
  const { status, stops, listed, query, filter, sort, selectedId, favorites, balance, formatNumber, formatMoney } = props
  const t = useTranslations("taxi.rail")
  const tl = useTranslations("taxi.list")
  const tc = useTranslations("taxi.compass")
  const te = useTranslations("taxi.events")
  const say = useSay()

  const regions = useMemo(() => regionCounts(stops), [stops])
  const reachCount = useMemo(() => stops.filter((s) => !s.unaffordable).length, [stops])
  const unfiltered = !query.trim() && filter === FILTER_ALL
  const listedIds = useMemo(() => listed.map((s) => s.id), [listed])

  // Shortcuts: starred stops first, then the latest trips, six at most. Only on the unfiltered view —
  // a shortcut that ignores the search the player just typed would be a second list.
  const shortcuts = useMemo(() => {
    const byId = new Map(stops.map((s) => [s.id, s] as const))
    const ids = [...favorites, ...props.recents.filter((id) => !favorites.includes(id))]
    return ids
      .slice(0, SHORTCUTS)
      .map((id) => ({ stop: byId.get(id), fav: favorites.includes(id) }))
      .filter((x): x is { stop: EnrichedStop; fav: boolean } => Boolean(x.stop))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `props.recents` is the whole input
  }, [stops, favorites, props.recents])

  // «Eventos ahora»: only hunts whose stop is in the list (Consulta leaves its origin stop out).
  const hunts = useMemo(() => {
    const byId = new Map(stops.map((s) => [s.id, s] as const))
    return props.events.flatMap((event) => {
      const stop = byId.get(event.stopId)
      return stop ? [{ event, stop }] : []
    })
  }, [stops, props.events])

  const priceText = (s: EnrichedStop) => (s.here || s.price == null ? "—" : formatMoney(s.price))

  const chip = (id: StopFilter, label: string, n: number, ok?: boolean) => (
    <button
      key={id}
      type="button"
      className={cn("tx-chip", filter === id && "tx-on", ok && "tx-chip-ok")}
      aria-pressed={filter === id}
      onClick={() => props.onFilter(filter === id && id !== FILTER_ALL ? FILTER_ALL : id)}
    >
      {label}
      <span className="tx-chip-n">{status === "ok" ? n : "—"}</span>
    </button>
  )

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      props.onQuery("")
      return
    }
    if (!listedIds.length) return
    const i = selectedId ? listedIds.indexOf(selectedId) : -1
    if (e.key === "ArrowDown") {
      e.preventDefault()
      props.onPick(listedIds[Math.min(listedIds.length - 1, i + 1)])
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      props.onPick(listedIds[Math.max(0, i - 1)])
    } else if (e.key === "Enter" && i < 0) {
      props.onPick(listedIds[0])
    }
  }

  return (
    <aside className="tx-rail" aria-label={t("aria")}>
      <div className="tx-rail-top">
        <label className="tx-search">
          <Icon name="search" size={16} />
          <span className="sr-only">{t("searchLabel")}</span>
          <input
            ref={props.searchRef}
            type="search"
            value={query}
            onChange={(e) => props.onQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
          />
          {query ? (
            <button type="button" className="tx-search-x" onClick={() => props.onQuery("")} aria-label={t("clearSearch")}>
              <Icon name="x" size={14} />
            </button>
          ) : null}
        </label>
        <div className="tx-filters">
          <div className="tx-chips" role="group" aria-label={t("filterLabel")}>
            {chip(FILTER_ALL, t("filters.all"), stops.length)}
            {balance != null ? chip(FILTER_REACH, t("filters.reach"), reachCount, true) : null}
            {regions.map(([name, n]) => chip(name, name, n))}
          </div>
        </div>
        {props.consultaFrom && status === "ok" ? (
          <p className="tx-rail-nota" role="note">
            {t("consultaNote", { stop: props.consultaFrom })}
          </p>
        ) : null}
      </div>

      <div className="tx-rail-scroll">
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
          </div>
        ) : null}

        {status === "ok" && unfiltered && shortcuts.length > 0 ? (
          <section className="tx-blk">
            <h2 className="tx-eyebrow">{t("shortcuts")}</h2>
            <div className="tx-atajos">
              {shortcuts.map(({ stop, fav }) => {
                const price = stop.here ? t("here") : stop.price != null ? formatMoney(stop.price) : "—"
                const title = t("shortcutTitle", { name: stop.name, price, kind: fav ? "saved" : "recent" })
                return (
                  <button
                    key={stop.id}
                    type="button"
                    className={cn("tx-atajo", selectedId === stop.id && "tx-on")}
                    onClick={() => props.onPick(stop.id)}
                    title={title}
                    aria-label={title}
                  >
                    <span className="tx-atajo-h">
                      <span className="tx-code">{stop.code}</span>
                      <Icon name={fav ? "star" : "clock"} size={13} />
                    </span>
                    <span className="tx-atajo-n">{stop.name}</span>
                    <span className="tx-atajo-p">{stop.here ? t("here") : stop.price != null ? formatMoney(stop.price) : "—"}</span>
                  </button>
                )
              })}
            </div>
          </section>
        ) : null}

        {status === "ok" && unfiltered && hunts.length > 0 ? (
          <section className="tx-blk">
            <h2 className="tx-eyebrow">{te("title")}</h2>
            {hunts.map(({ event, stop }) => (
              <button key={event.id} type="button" className="tx-evento" onClick={() => props.onPick(stop.id)}>
                <span className="tx-evento-ic">
                  <Icon name="flag" size={15} />
                </span>
                <span className="tx-evento-t">
                  <b>{event.title}</b>
                  <span>{te("sub", { type: te(`type.${event.type}`), stop: stop.name })}</span>
                </span>
                <span className="tx-evento-c">{say(endsMsg(event.minutesLeft))}</span>
              </button>
            ))}
          </section>
        ) : null}

        {status === "ok" ? (
          <section className="tx-blk">
            <div className="tx-list-head">
              <h2 className="tx-eyebrow">{tl("count", { n: listed.length })}</h2>
              <label className="tx-orden">
                <span className="sr-only">{t("sortLabel")}</span>
                <select value={sort} onChange={(e) => props.onSort(e.target.value as StopSort)} aria-label={t("sortLabel")}>
                  <option value="near">{t("sort.near")}</option>
                  <option value="far">{t("sort.far")}</option>
                  <option value="az">{t("sort.az")}</option>
                </select>
              </label>
            </div>
            <div className="tx-stops" role="list">
              {listed.map((s) => {
                const fav = favorites.includes(s.id)
                return (
                  <div key={s.id} className={cn("tx-stop", selectedId === s.id && "tx-on", s.unaffordable && "tx-caro")} role="listitem">
                    <button type="button" className="tx-stop-main" data-tx-stop={s.id} onClick={() => props.onPick(s.id)} aria-pressed={selectedId === s.id}>
                      <span className="tx-code">{s.code}</span>
                      <span className="tx-stop-t">
                        <b>{s.name}</b>
                        <span className="tx-stop-m">
                          {s.bearing != null && !s.here ? (
                            <span className="tx-brg" style={{ transform: `rotate(${s.bearing}deg)` }}>
                              <Icon name="nav" size={11} />
                            </span>
                          ) : null}
                          {s.here
                            ? tl("here")
                            : s.dist != null && s.compass
                              ? tl("meta", { dist: formatNumber(s.dist), compass: tc(s.compass) })
                              : (s.region ?? "")}
                          {s.event ? (
                            <span className="tx-stop-evf" title={te("flag")}>
                              <Icon name="flag" size={12} />
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="tx-stop-p">
                        <b>{priceText(s)}</b>
                        <span className="tx-stop-x">
                          {s.unaffordable && s.price != null && balance != null ? tl("short", { missing: formatMoney(s.price - balance) }) : ""}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={cn("tx-star", fav && "tx-on")}
                      onClick={() => props.onToggleFavorite(s.id)}
                      aria-pressed={fav}
                      aria-label={fav ? tl("unstar", { name: s.name }) : tl("star", { name: s.name })}
                    >
                      <Icon name="star" size={15} />
                    </button>
                  </div>
                )
              })}
            </div>
            {listed.length === 0 ? (
              <div className="tx-vacio">
                <b>{t("noMatch.title")}</b>
                <span>{query.trim() ? t("noMatch.query", { query: query.trim() }) : t("noMatch.filter")}</span>
                <button
                  type="button"
                  className="tx-btn"
                  onClick={() => {
                    props.onQuery("")
                    props.onFilter(FILTER_ALL)
                  }}
                >
                  {t("noMatch.showAll")}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </aside>
  )
}
