"use client"

import { useTranslations } from "next-intl"
import { Panel } from "../../_components/ui"

interface ScoreboardProps {
  /** The round's running multiplier — the figure a Voltorb takes away. */
  round: number
  /** Coins kept from cleared and cashed-out rounds. */
  banked: number
  level: number
}

/**
 * The cabinet's score readout. The big figure is the round multiplier, with the
 * level and the bank underneath. The bank is the only total there is: it moves
 * when a round is cleared or cashed out, never mid-round.
 */
export default function Scoreboard({ round, banked, level }: ScoreboardProps) {
  const t = useTranslations("arcade")
  return (
    <Panel tone="cyan" tight>
      <div className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-cyan">
        {t("voltorb.round")}
      </div>
      <div
        key={round}
        className="ar-glow-cyan animate-ar-pop py-2 text-center font-ar-display text-[1.625rem] tabular-nums text-ar-ink motion-reduce:animate-none"
      >
        <span className="text-ar-cyan">×</span>
        {round}
      </div>
      <div className="flex items-center justify-between font-ar-mono text-[0.6875rem] text-ar-ink-dim">
        <span>
          {t("voltorb.level")} <b className="text-ar-ink">{level}</b>
        </span>
        <span role="img" aria-label={t("voltorb.coinsAria", { count: banked })}>
          {t("voltorb.banked")} <b className="tabular-nums text-ar-amber">{banked}</b>
        </span>
      </div>
    </Panel>
  )
}
