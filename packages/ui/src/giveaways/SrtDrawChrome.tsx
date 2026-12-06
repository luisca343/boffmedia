import * as React from "react"
import { Avatar, Badge, Button, CAPTION, IconButton } from "../primitives"
import { cn } from "../cn"
import { useGiveawaysT } from "./i18n"
import type { SrtDrawPhase } from "./draw-stage"
import { initials } from "./draw-util"

/**
 * Chrome shared by every draw mode. It owns its own translations
 * (`common.giveaways.reel`) so no stage can drift into hardcoded copy.
 */

export interface SrtDrawHeadProps {
  phase: SrtDrawPhase
  currentWinner: string
  /** 0-based index of the run in progress. */
  stepIndex: number
  totalSteps: number
  size?: "default" | "large"
}

export function SrtDrawHead({
  phase,
  currentWinner,
  stepIndex,
  totalSteps,
  size = "default",
}: SrtDrawHeadProps) {
  const t = useGiveawaysT("common.giveaways.reel")
  const isLanded = phase === "landed" || phase === "done"
  const title = isLanded
    ? t("landed", { name: currentWinner })
    : totalSteps === 1
      ? t("spinning")
      : t("spinningOf", { i: stepIndex + 1, n: totalSteps })

  return (
    <div className="mb-4 flex items-center gap-3 px-1">
      <Badge tone="accent" live={!isLanded}>{isLanded ? t("landedTag") : t("live")}</Badge>
      <h2
        className={cn(
          "font-display font-bold italic uppercase tracking-text transition-colors",
          size === "large" ? "text-[clamp(1.5rem,3vw,2.5rem)]" : "text-18 leading-7",
        )}
        aria-live="polite"
      >
        {title}
      </h2>
    </div>
  )
}

export interface SrtDrawControlsProps {
  isSpinning: boolean
  /** Winners that have already landed, in order. */
  landedWinners: string[]
  /** How many winners this draw has in total (the rail's denominator). */
  totalWinners: number
  muted: boolean
  onMutedChange: (muted: boolean) => void
  onSkip: () => void
}

export function SrtDrawControls({
  isSpinning,
  landedWinners,
  totalWinners,
  muted,
  onMutedChange,
  onSkip,
}: SrtDrawControlsProps) {
  const t = useGiveawaysT("common.giveaways.reel")

  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      {totalWinners > 1 && landedWinners.length > 0 ? (
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto bm-scroll">
          {landedWinners.map((name, idx) => (
            <div
              key={`${idx}-${name}`}
              className="flex flex-none items-center gap-2 border border-line-2 bg-panel-2 px-[0.625rem] py-[0.4375rem]"
            >
              <Avatar className="h-[1.5rem] w-[1.5rem] flex-none text-10">{initials(name)}</Avatar>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-mono text-12 leading-4 font-medium text-txt">{name}</span>
                <span className={cn(CAPTION, "text-txt-muted")}>
                  {t("winnerOf", { i: idx + 1, n: totalWinners })}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="min-w-0 flex-1" />
      )}

      <div className="flex flex-none items-center gap-2">
        {isSpinning && (
          <Button variant="ghost" size="sm" icon="skip" onClick={onSkip}>
            {t("skip")}
          </Button>
        )}
        <IconButton
          name={muted ? "mute" : "volume"}
          aria-label={muted ? t("soundOff") : t("soundOn")}
          variant="ghost"
          size="sm"
          onClick={() => onMutedChange(!muted)}
          aria-pressed={muted}
        />
      </div>
    </div>
  )
}
