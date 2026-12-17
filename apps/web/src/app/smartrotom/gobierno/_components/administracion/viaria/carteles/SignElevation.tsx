"use client"

import { useTranslations } from "next-intl"
import { HighwaySign, type CartelDestinationDisplay } from "../../../admin/HighwaySign"
import { cartelDirection } from "@/app/smartrotom/gobierno/_utils/viaria/signs"
import type { SignDirection } from "@/app/smartrotom/gobierno/_types/viaria"

export interface SignElevationRow {
  destination: string
  distance: string | number
  direction: SignDirection
}

/**
 * The front elevation of a sign on its posts, over a grid. It draws the same `HighwaySign` as the image route,
 * so the preview and the shared picture never disagree. The sign keeps its own inline colours.
 */
export function SignElevation({ name, roadCode, rows, idPrefix }: { name: string; roadCode: string; rows: readonly SignElevationRow[]; idPrefix: string }) {
  const t = useTranslations("boletin.viaria.carteles")
  const destinations: CartelDestinationDisplay[] = rows.map((r) => ({ dest: r.destination, dist: r.distance, dir: cartelDirection(r.direction) }))
  return (
    <figure role="img" aria-label={t("elevationLabel", { name: name || t("unnamed") })} id={`${idPrefix}-elevation`} className="m-0 flex flex-col items-center gap-0 py-8" style={{ minHeight: 420, background: "var(--p)", backgroundImage: "linear-gradient(var(--h2) 1px, transparent 1px), linear-gradient(90deg, var(--h2) 1px, transparent 1px)", backgroundSize: "24px 24px" }}>
      <HighwaySign type="autopista" highway={roadCode} destinations={destinations} unit={t("unit")} width={440} />
      <div className="flex justify-between" style={{ width: 440 }} aria-hidden="true">
        <span style={{ width: 8, height: 120, background: "var(--m)" }} />
        <span style={{ width: 8, height: 120, background: "var(--m)" }} />
      </div>
      <div aria-hidden="true" style={{ width: 460, height: 12, background: "repeating-linear-gradient(135deg, var(--m) 0 2px, transparent 2px 6px)", borderTop: "2px solid var(--m)" }} />
      <figcaption className="mt-4 italic" style={{ color: "var(--m)", fontFamily: "var(--serif)" }}>
        {t("caption")}
      </figcaption>
    </figure>
  )
}
