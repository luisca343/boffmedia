"use client"

import { useTranslations } from "next-intl"

/**
 * The 4 px progress bar on the bottom edge of a thumbnail (Tube-Library). Put it
 * inside the Thumb's `relative` box. `percent` is whole, 1 to 100; the text
 * equivalent is "Visto al 42 %" for assistive tech.
 */
export function ResumeBar({ percent }: { percent: number }) {
  const t = useTranslations("mewtube.library")
  const value = Math.min(100, Math.max(0, Math.round(percent)))
  return (
    <span
      role="img"
      aria-label={t("watchedPercent", { percent: value })}
      className="absolute inset-x-0 bottom-0 block h-1 bg-mtb-bg/70"
    >
      <span className="block h-full bg-mtb-accent" style={{ width: `${value}%` }} />
    </span>
  )
}
