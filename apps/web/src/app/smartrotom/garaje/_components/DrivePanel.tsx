"use client"

import { useTranslations } from "next-intl"
import type { Dealer } from "../_hooks/useDealer"

export function DrivePanel({ dealer }: { dealer: Dealer }) {
  const t = useTranslations("garaje.dealer")
  const ride = dealer.frame?.drive
  if (ride?.remaining === undefined) return null
  const minutes = Math.floor(ride.remaining / 60)
  const seconds = String(ride.remaining % 60).padStart(2, "0")
  const ref = ride.ref
  return (
    <section className="gd-drive" aria-label={t("drive")}>
      <div>
        <b>{t("driveName", { name: ride.name ?? "" })}</b>
        <p>{t("driveDistance", { distance: ride.distance ?? 0 })}</p>
        <progress value={Math.min(300, ride.distance ?? 0)} max={300} aria-label={t("driveMeter")} />
        {ride.warning && <p role="status">{ride.warning}</p>}
      </div>
      <strong>{minutes}:{seconds}</strong>
      {ref && <button type="button" disabled={dealer.busy} onClick={() => void dealer.request(dealer.offset, undefined, false, ref)}>
        {dealer.busy ? t("ending") : t("end")}
      </button>}
    </section>
  )
}
