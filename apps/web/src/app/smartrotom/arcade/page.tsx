"use client"

import { useTranslations } from "next-intl"
import { CabinetHall } from "./_components/CabinetHall"
import { Marquee } from "./_components/Marquee"
import { StepTracker } from "./_components/StepTracker"
import { Button, Panel } from "./_components/ui"
import { useArcadeStreak, useRewardsBanner } from "./_hooks/queries"

/**
 * Hoy: the marquee (day of seven, the one claim button, the week), the day in
 * four steps, then the hall of machines. If the streak or the banner cannot
 * load, one error with Reintentar takes the marquee's and the tracker's place
 * and the hall stays exactly where it was, usable.
 */
export default function ArcadePage() {
  const t = useTranslations("arcade")
  const streak = useArcadeStreak()
  const banner = useRewardsBanner()
  const failed = streak.isError || banner.isError

  return (
    <div className="flex flex-col gap-3 min-[1100px]:gap-6">
      {failed ? (
        <Panel tone="magenta" role="alert" tight>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-ar-display text-sm text-ar-ink">{t("states.errorTitle")}</h1>
              <p className="mt-1.5 max-w-[40rem] text-[0.8125rem] text-ar-ink-dim">{t("states.errorBody")}</p>
            </div>
            <Button
              variant="accent"
              size="md"
              onClick={() => {
                void streak.refetch()
                void banner.refetch()
              }}
            >
              {t("states.retry")}
            </Button>
          </div>
        </Panel>
      ) : (
        <>
          <Marquee />
          <StepTracker />
        </>
      )}
      <CabinetHall />
    </div>
  )
}
