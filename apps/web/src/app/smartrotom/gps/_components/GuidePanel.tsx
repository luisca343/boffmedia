"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { RoadGuide } from "@/services/mcef/mcefApi"
import { guideLine } from "../_utils/guide"
import { GpButton, GpManeuverIcon, GpPinIcon } from "./ui"

/**
 * The live guide of an active trip (design HUD): a floating card with the violet manoeuvre square,
 * the distance to the next turn, the instruction, the road chip, «destination · remaining» and the
 * round «Terminar ruta» call to action. Any other state is one clear status line in the same card.
 * The instruction is built from the semantic guide; no Spanish text is parsed.
 */
export function GuidePanel({
  destinationLabel,
  guide,
  stopping,
  onStop,
  error,
}: {
  destinationLabel: string
  guide: RoadGuide
  stopping: boolean
  onStop: () => void
  error?: string
}) {
  const t = useTranslations("gps")
  const line = guideLine(guide)
  const remaining = guide.remaining !== undefined ? t("guide.remaining", { distance: Math.round(guide.remaining) }) : null
  const footer = [destinationLabel, remaining].filter(Boolean).join(" · ")

  let head: React.ReactNode
  if (line.kind === "maneuver") {
    const maneuver = t(`guide.maneuvers.${line.maneuverKey}`, { exit: guide.exit ?? 0 })
    const glyph = line.maneuverKey === "roundaboutExit" ? "roundabout" : line.maneuverKey
    head = (
      <div className="flex min-w-0 items-start gap-4">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-gp-route text-white">
          <GpManeuverIcon kind={glyph} className="h-7 w-7" />
        </span>
        <div className="min-w-0 flex-1">
          {line.distance !== undefined ? (
            <p className="flex flex-wrap items-center gap-2 text-[1.75rem] font-extrabold leading-none">
              <span aria-live="polite">{t("guide.distance", { distance: line.distance })}</span>
              {line.road ? <span className="rounded-full bg-gp-water/35 px-3 py-1 text-[0.9375rem] font-bold">{line.road}</span> : null}
            </p>
          ) : line.road ? (
            <span className="inline-block rounded-full bg-gp-water/35 px-3 py-1 text-[0.9375rem] font-bold">{line.road}</span>
          ) : null}
          <p className="mt-1 text-[1.125rem] font-semibold leading-snug" aria-live="polite">
            {maneuver}
          </p>
        </div>
      </div>
    )
  } else {
    const primary = line.kind === "walk" ? t("guide.walk", { distance: line.distance }) : t(`guide.${line.key}`)
    head = (
      <div className="flex min-w-0 items-center gap-4">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-gp-route text-white">
          <GpPinIcon className="h-7 w-7" />
        </span>
        <p className="min-w-0 flex-1 text-[1.25rem] font-bold leading-tight" aria-live="polite">
          {primary}
        </p>
      </div>
    )
  }

  return (
    <section aria-label={t("active.title")} className="flex flex-col gap-4 rounded-[26px] bg-gp-paper p-5 text-gp-ink shadow-[0_14px_34px_-14px_rgb(24_55_74/0.55)]">
      <div className="flex flex-col gap-3">
        <p className="text-[0.8125rem] font-semibold text-gp-ink/70">{t("active.title")}</p>
        {head}
        {footer ? <p className="text-[0.9375rem] text-gp-ink/70 [overflow-wrap:anywhere]">{footer}</p> : null}
      </div>
      {error ? (
        <p role="alert" className="text-[0.9375rem] font-semibold">
          {error}
        </p>
      ) : null}
      <GpButton loading={stopping} onClick={onStop}>
        {stopping ? t("active.stopping") : t("active.stop")}
      </GpButton>
    </section>
  )
}
