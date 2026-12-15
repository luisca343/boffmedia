"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button } from "../../_components/ui"
import BombBurst from "./VoltorbIcon"

interface MemoPanelProps {
  memoMode: boolean
  selectedMark: number
  /** The round is over: nothing here answers. */
  disabled: boolean
  onToggleMemoMode: () => void
  onSelectMark: (mark: number) => void
}

// The pad, left to right: the bomb (mark 0), then the three multipliers.
const MARKS = [0, 1, 2, 3] as const

/**
 * The memo: a note-taking mode that never flips a card. The toggle sits in a fixed slot and
 * the four note keys are always there (greyed while memo is off), so switching it on or off
 * never moves the board or the buttons around it.
 */
export default function MemoPanel({ memoMode, selectedMark, disabled, onToggleMemoMode, onSelectMark }: MemoPanelProps) {
  const t = useTranslations("arcade")
  return (
    <div className="grid gap-2 rounded-[10px] border-2 border-[#3a1d12] bg-[#1f0e08] p-3 arw-1800:gap-1.5 arw-1800:p-2.5">
      <Button
        variant={memoMode ? "cyan" : "neutral"}
        size="md"
        full
        disabled={disabled}
        aria-pressed={memoMode}
        onClick={onToggleMemoMode}
      >
        {memoMode ? t("voltorb.memo.on") : t("voltorb.memo.off")}
      </Button>

      <div role="group" aria-label={t("voltorb.memo.group")} className="grid grid-cols-4 gap-1.5">
        {MARKS.map((mark) => {
          const on = memoMode && selectedMark === mark
          return (
            <button
              key={mark}
              type="button"
              disabled={!memoMode || disabled}
              aria-pressed={on}
              aria-label={mark === 0 ? t("voltorb.memo.markBomb") : t("voltorb.memo.markNumber", { mark })}
              onClick={() => onSelectMark(mark)}
              className={cn(
                "grid min-h-[44px] place-items-center rounded-lg border-2 font-ar-display text-[17px] leading-none",
                "disabled:cursor-not-allowed disabled:opacity-40",
                on
                  ? "border-[#fff3c4] bg-[linear-gradient(#ffd77a,#ffb52e)] text-[#2a1403]"
                  : "border-[#5e3526] bg-[#2b1712] text-[#f8ead0] enabled:hover:bg-[#40201a]",
              )}
            >
              {mark === 0 ? <BombBurst className={cn("h-[17px] w-[17px]", on ? "text-[#a3211c]" : "text-[#ff8a75]")} /> : mark}
            </button>
          )
        })}
      </div>

      <p className="m-0 font-ar text-[13px] text-[#c9a57a]">{t("voltorb.memo.help")}</p>
    </div>
  )
}
