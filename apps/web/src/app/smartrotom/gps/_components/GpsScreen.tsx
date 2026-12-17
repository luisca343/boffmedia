"use client"

import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useGps } from "../_hooks/useGps"
import { GpsWorkspace } from "./GpsWorkspace"

const GARAGE_PATH = "/smartrotom/garaje"

/**
 * Owns the GPS session and decides between the notice and the workspace. Until the game confirms
 * navigation, nothing is drawn: no empty map, no placeholder destinations.
 */
export function GpsScreen() {
  const t = useTranslations("gps")
  const router = useRouter()
  const gps = useGps(t("destinations.myVehicle"))

  if (gps.capability === "ready") return <GpsWorkspace gps={gps} />

  const unsupported = gps.capability === "unsupported"
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="flex max-w-md flex-col gap-3 rounded-[29px] bg-gp-paper p-6 text-gp-ink">
        <h2 className="font-semibold text-[1.25rem]">{unsupported ? t("unsupported.title") : t("checking")}</h2>
        {unsupported ? <p className="text-[0.9375rem]">{t("unsupported.body")}</p> : null}
        {unsupported ? (
          <button
            type="button"
            onClick={() => router.push(GARAGE_PATH)}
            className="self-start rounded-full border-2 border-gp-ink px-4 py-2 font-semibold text-gp-ink"
          >
            {t("backGarage")}
          </button>
        ) : null}
      </div>
    </div>
  )
}
