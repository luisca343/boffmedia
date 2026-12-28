"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { useDistance } from "../_hooks/useDistance"
import { travelTime } from "../_utils/route"
import { GpButton } from "./ui"

/** What is left of the trip and the way to end it. Without a figure to give it only names the destination. */
export function TripBar({ name, remaining, arrived = false, stopping, error, onStop }: { name: string; remaining?: number; arrived?: boolean; stopping: boolean; error?: string; onStop: () => void }) {
  const t = useTranslations("gps")
  const distance = useDistance()
  const time = remaining ? travelTime(remaining) : null
  return (
    <section className="gp-bar" aria-label={t("active.title")}>
      {time && remaining ? (
        <>
          <div>
            <b>{t(`units.${time.unit}`, { value: time.value })}</b>
            <small>{t("active.time")}</small>
          </div>
          <div>
            <b>{distance(remaining)}</b>
            <small>{t("active.until", { place: name })}</small>
          </div>
        </>
      ) : (
        <div>
          <b>{name}</b>
          <small>{t("active.destination")}</small>
        </div>
      )}
      <GpButton tone="outline" loading={stopping} onClick={onStop}>
        {stopping ? t("active.stopping") : arrived ? t("active.close") : t("active.stop")}
      </GpButton>
      {error ? <p role="alert">{error}</p> : null}
    </section>
  )
}
