"use client"

import { useTranslations } from "next-intl"
import { Led } from "../../_components/ui"
import { MAX_LEVEL } from "../_utils/scoring"

interface ScoreboardProps {
  /** The round's running multiplier: what a bomb takes away. */
  round: number
  /** Coins kept from cleared and cashed-out rounds. */
  banked: number
  level: number
}

/**
 * The three counters of the machine. The bank is the only total: it moves when a round is
 * cleared or cashed out, never in the middle of one.
 */
export default function Scoreboard({ round, banked, level }: ScoreboardProps) {
  const t = useTranslations("arcade")
  const rows = [
    { label: t("voltorb.round"), led: <Led value={String(round).padStart(2, "0")} size="lg" /> },
    { label: t("voltorb.bank"), led: <Led value={banked} /> },
    { label: t("voltorb.level"), led: <Led value={`${level}/${MAX_LEVEL}`} /> },
  ]
  return (
    <div className="grid gap-2 rounded-[10px] border-2 border-[#3a1d12] bg-[#1f0e08] p-3 arw-1800:gap-1.5 arw-1800:p-2.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-2.5">
          <small className="font-ar text-[14px] font-bold text-[#f0dcc0]">{row.label}</small>
          {row.led}
        </div>
      ))}
    </div>
  )
}
