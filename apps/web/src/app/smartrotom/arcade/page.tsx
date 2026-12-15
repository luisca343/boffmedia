"use client"

import { useTranslations } from "next-intl"
import { CabinetHall } from "./_components/CabinetHall"
import { PrizeCounters } from "./_components/PrizeCounters"
import { PrizeDisplay } from "./_components/PrizeDisplay"
import { Button, Panel } from "./_components/ui"
import { useArcadeStreak, useRewardsBanner } from "./_hooks/queries"

/**
 * Hoy: the prize machine (the day's prize, the vitrina, the one claim button, the bandeja),
 * the two counters of what is waiting, then the hall of cabinets. If the streak or the
 * banner cannot load, one error with Reintentar takes the machine's place and the hall stays
 * exactly where it was, usable.
 */
export default function ArcadePage() {
  const t = useTranslations("arcade")
  const streak = useArcadeStreak()
  const banner = useRewardsBanner()
  const failed = streak.isError || banner.isError

  return (
    <div className="mx-auto flex max-w-[84rem] flex-col gap-5 arw-1100:gap-7">
      {failed ? (
        <Panel tone="magenta" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-ar-display text-[20px] font-normal text-ar-ink">{t("states.errorTitle")}</h1>
              <p className="mt-1.5 max-w-[40rem] font-ar text-[15px] text-ar-dim">{t("states.errorBody")}</p>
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
        <PrizeDisplay />
      )}
      <PrizeCounters />
      <CabinetHall />
    </div>
  )
}
