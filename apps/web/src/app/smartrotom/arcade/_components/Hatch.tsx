"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { ClaimPhase, LandedReward } from "../_hooks/useStreakClaim"
import { Button } from "./ui"

export interface HatchProps {
  landed: LandedReward | null
  phase: ClaimPhase
  signedIn: boolean
  /** The prize was already in the tray (a reload): no drop animation. */
  settled?: boolean
  className?: string
}

/**
 * The bandeja: the dark chute under the control deck where a collected prize lands, says
 * where it went, and offers the one next step (open the box, see the items). Money has no
 * button: it goes straight to the Starbank. Empty, it says where the prize will fall.
 */
export function Hatch({ landed, phase, signedIn, settled = false, className }: HatchProps) {
  const t = useTranslations("arcade")
  const full = landed !== null && phase !== "claiming"

  return (
    <div className={cn("ar-hatch", className)} data-full={full} aria-live="polite">
      {!full ? (
        <p>{phase === "claiming" ? t("hatch.dropping") : signedIn ? t("hatch.empty") : t("hatch.emptySignedOut")}</p>
      ) : (
        <>
          <div className={cn("ar-hatch-in flex min-w-0 items-center gap-3", settled && "!animate-none")}>
            <span aria-hidden className="inline-flex shrink-0">
              {landed.art}
            </span>
            <div className="min-w-0">
              <b className="block truncate font-ar text-[15px]">{landed.label}</b>
              <p className="text-[13px] opacity-80">{t(`hatch.${landed.landing}`)}</p>
            </div>
          </div>
          {landed.landing === "cajas" && (
            <Button variant="neutral" size="sm" href="/smartrotom/arcade/loot">
              {t("hatch.openBox")}
            </Button>
          )}
          {landed.landing === "objetos" && (
            <Button variant="neutral" size="sm" href="/smartrotom/arcade/coleccion">
              {t("hatch.viewItems")}
            </Button>
          )}
        </>
      )}
    </div>
  )
}
