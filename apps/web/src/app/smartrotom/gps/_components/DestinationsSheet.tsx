"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { placeKind, placeNear, type PlaceKind, type Plan } from "@/components/smartrotom/vial"
import { useDistance } from "../_hooks/useDistance"
import { GROUPS, searchDestinations, type Destination } from "../_utils/destinations"
import { GpIcon } from "./ui"

const KINDS: readonly PlaceKind[] = ["town", "hamlet", "spot"]

/**
 * Where to: the search and the places by kind, nearest first. The holder's vehicles say what they are near, the
 * places which roads reach them. A distance is by road; one that cannot be worked out is left out.
 */
export function DestinationsSheet({
  destinations,
  plan,
  loading = false,
  notice,
  query,
  onQueryChange,
  onChoose,
  onGarage,
  onBackToTrip,
}: {
  destinations: readonly Destination[]
  plan: Plan | null
  loading?: boolean
  notice?: string
  query: string
  onQueryChange: (next: string) => void
  onChoose: (destination: Destination) => void
  onGarage: () => void
  /** Present while a trip runs behind the list. */
  onBackToTrip?: () => void
}) {
  const t = useTranslations("gps")
  const distance = useDistance()
  const id = React.useId()
  const field = React.useRef<HTMLInputElement>(null)
  const [kind, setKind] = React.useState<PlaceKind | null>(null)
  const found = searchDestinations(destinations, query)
  const shown = kind ? found.filter((d) => d.group !== "vehicle" && placeKind(d.name) === kind) : found
  const detail = (d: Destination) => {
    if (d.group !== "vehicle") return d.codes.join(" · ")
    const place = d.at ? placeNear(plan, d.at) : null
    return place ? t("destinations.near", { place }) : t("destinations.myVehicle")
  }
  return (
    <aside className="gp-sheet" aria-label={t("destinations.title")}>
      <div className="gp-search">
        <GpIcon name="search" />
        <label className="sr-only" htmlFor={id}>
          {t("search.label")}
        </label>
        <input ref={field} id={id} value={query} placeholder={t("search.placeholder")} autoComplete="off" onChange={(e) => onQueryChange(e.target.value)} />
        {query ? (
          <button
            type="button"
            aria-label={t("search.clear")}
            onClick={() => {
              onQueryChange("")
              field.current?.focus()
            }}
          >
            <GpIcon name="close" />
          </button>
        ) : null}
      </div>
      <div role="group" aria-label={t("destinations.kinds")} className="gp-kinds">
        {[null, ...KINDS].map((k) => (
          <button key={k ?? "all"} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
            {t(`destinations.kind.${k ?? "all"}`)}
          </button>
        ))}
      </div>
      <div className="gp-list">
        {notice ? <p className="gp-notice">{notice}</p> : null}
        {loading ? (
          <p role="status" className="gp-empty">
            {t("destinations.loading")}
          </p>
        ) : null}
        {GROUPS.map((group) => {
          const rows = shown.filter((d) => d.group === group)
          return rows.length > 0 ? (
            <section key={group} aria-labelledby={`${id}-${group}`}>
              <h2 id={`${id}-${group}`}>{t(`destinations.group.${group}`)}</h2>
              {rows.map((d) => (
                <button key={d.key} type="button" className="gp-row" data-group={group} onClick={() => onChoose(d)}>
                  <span className="gp-row-sign">
                    <GpIcon name={group} />
                  </span>
                  <span className="gp-row-text">
                    <b>{d.name}</b>
                    <small>{detail(d)}</small>
                  </span>
                  {d.metres !== null ? <span className="gp-far">{distance(d.metres)}</span> : null}
                </button>
              ))}
            </section>
          ) : null
        })}
        {!loading && shown.length === 0 ? (
          <p role="status" className="gp-empty">
            <b>{t("destinations.noMatches")}</b>
            {t("destinations.noMatchesHint")}
          </p>
        ) : null}
      </div>
      {onBackToTrip ? (
        <button type="button" className="gp-sheet-link" onClick={onBackToTrip}>
          <GpIcon name="back" />
          {t("active.back")}
        </button>
      ) : (
        <button type="button" className="gp-sheet-link" onClick={onGarage}>
          <GpIcon name="vehicle" />
          {t("backGarage")}
        </button>
      )}
    </aside>
  )
}
