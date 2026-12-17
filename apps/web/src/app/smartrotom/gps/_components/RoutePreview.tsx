"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { formatBlocks, formatDuration } from "../_utils/format"
import { GpButton, GpIconButton, GpNavIcon, GpPinIcon, GpCloseIcon } from "./ui"

/**
 * The route bar at the bottom (design 81): origin and destination, the distance and time, and the
 * single start action in a round 56 px call to action. `starting` locks the action while the mod
 * accepts the route, so it is never started twice. Without a route the bar says so and offers no CTA.
 */
export function RoutePreview({
  destinationLabel,
  distanceBlocks,
  seconds,
  fromLabel,
  note,
  error,
  starting = false,
  onStart,
  onClose,
}: {
  destinationLabel: string
  /** Null when there is no route to show. */
  distanceBlocks: number | null
  seconds?: number | null
  fromLabel?: string
  /** On-foot leg text, e.g. «Continúa a pie 6 m». Shown under the destination. */
  note?: string
  /** A failed start, already translated. The route stays on screen so the player can retry. */
  error?: string
  starting?: boolean
  onStart: () => void
  onClose: () => void
}) {
  const t = useTranslations("gps")
  const bar = "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[24px] bg-gp-paper p-4 text-gp-ink shadow-[0_14px_34px_-14px_rgb(24_55_74/0.55)]"
  if (distanceBlocks === null) {
    return (
      <div className={bar}>
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#EDE7FB] text-gp-route">
          <GpPinIcon className="h-6 w-6" />
        </span>
        <div className="min-w-[11rem] flex-1">
          <p className="text-[1.25rem] font-bold leading-tight">{destinationLabel}</p>
          <p className="text-[0.9375rem]">{t("route.noRoute")}</p>
        </div>
        <GpIconButton label={t("route.close")} onClick={onClose}>
          <GpCloseIcon className="h-5 w-5" />
        </GpIconButton>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {error ? (
        <p role="alert" className="rounded-[16px] bg-gp-paper px-4 py-2 text-[0.9375rem] font-semibold text-gp-ink shadow-[0_8px_20px_-10px_rgb(24_55_74/0.5)]">
          {error}
        </p>
      ) : null}
      <div className={bar}>
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#EDE7FB] text-gp-route">
          <GpPinIcon className="h-6 w-6" />
        </span>
        <div className="min-w-[11rem] flex-1">
          {fromLabel ? <p className="truncate text-[0.875rem] text-gp-ink/70">{t("route.from")} {fromLabel}</p> : null}
          <p className="truncate text-[1.5rem] font-extrabold leading-tight [overflow-wrap:anywhere]">{destinationLabel}</p>
          {note ? <p className="text-[0.875rem]">{note}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[1.125rem] font-bold">{t("route.blocks", { count: formatBlocks(distanceBlocks) })}</p>
          {seconds != null ? <p className="text-[0.875rem] text-gp-ink/70">{formatDuration(seconds)}</p> : null}
        </div>
        <GpButton loading={starting} onClick={onStart} className="w-auto shrink-0 px-6">
          <GpNavIcon className="h-5 w-5" />
          {starting ? t("route.starting") : t("route.start")}
        </GpButton>
        <GpIconButton label={t("route.close")} onClick={onClose}>
          <GpCloseIcon className="h-5 w-5" />
        </GpIconButton>
      </div>
    </div>
  )
}
