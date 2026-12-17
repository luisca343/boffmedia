"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { Destination } from "../_types/map"
import { GpDestinationRow, GpSearchField } from "./ui"
import { GpCarIcon, GpNavIcon, GpPinIcon } from "./ui/icons"

/**
 * The floating panel (design 81): the «Wingull GPS» brand, the search field, the destinations and,
 * when given, a footer («Mi garaje»). The list is a plain set of buttons with `aria-pressed`, so
 * keyboard users reach each row with Tab and the selection is announced without a roving-tabindex
 * pattern. Filtering is by name, done here from `query`. A row shows a road only when the network
 * sent one; nothing is invented to fill the line.
 */
export function DestinationsPanel({
  destinations,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  footer,
  id = "gp-search",
  className,
}: {
  destinations: readonly Destination[]
  selectedId: string | null
  onSelect: (id: string) => void
  query: string
  onQueryChange: (next: string) => void
  footer?: React.ReactNode
  id?: string
  className?: string
}) {
  const t = useTranslations("gps")
  const needle = query.trim().toLowerCase()
  const shown = needle ? destinations.filter((d) => d.name.toLowerCase().includes(needle)) : destinations
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={
        className ??
        "flex h-full min-h-0 w-full flex-col gap-4 rounded-[29px] bg-gp-paper p-6 text-gp-ink shadow-[0_18px_40px_-18px_rgb(24_55_74/0.55)]"
      }
    >
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-[15px] bg-gp-route text-white shadow-[0_8px_18px_-8px_rgb(62_30_140/0.7)]">
          <GpNavIcon className="h-6 w-6" />
        </span>
        <h2 id={`${id}-title`} className="text-[1.75rem] font-extrabold leading-none tracking-[-0.02em]">
          {t("brand")} <span className="text-gp-route">{t("title")}</span>
        </h2>
      </div>
      <GpSearchField
        id={id}
        label={t("search.label")}
        placeholder={t("search.placeholder")}
        clearLabel={t("search.clear")}
        value={query}
        onChange={onQueryChange}
      />
      <p className="text-[0.75rem] font-bold uppercase tracking-[0.14em] text-gp-ink/60">{t("destinations.title")}</p>
      <div className="flex min-h-0 flex-col gap-1 overflow-y-auto" role="group" aria-label={t("destinations.list")}>
        {shown.length === 0 ? (
          <p className="px-2 py-4 text-[0.9375rem]">{t("destinations.noMatches")}</p>
        ) : (
          shown.map((d) => (
            <GpDestinationRow
              key={`${d.kind}:${d.id}`}
              name={d.name}
              meta={d.meta}
              icon={d.kind === "vehicle" ? <GpCarIcon className="h-5 w-5" /> : <GpPinIcon className="h-5 w-5" />}
              selected={d.id === selectedId}
              onSelect={() => onSelect(d.id)}
            />
          ))
        )}
      </div>
      {footer ? <div className="border-t border-gp-ink/10 pt-3">{footer}</div> : null}
    </section>
  )
}
