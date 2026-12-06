"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Panel } from "../../_components/ui"

interface MemoPanelProps {
  memoMode: boolean
  selectedMark: number
  onToggleMemoMode: () => void
  onSelectMark: (mark: number) => void
}

// The pad, left to right: the three multipliers, then the bomb (mark 0).
const KEYS: { mark: number; glyph: string }[] = [
  { mark: 1, glyph: "1" },
  { mark: 2, glyph: "2" },
  { mark: 3, glyph: "3" },
  { mark: 0, glyph: "⚡" },
]

const KEY_STATE = {
  active: "border-ar-magenta/50 bg-ar-magenta/[.18] text-ar-magenta-2",
  idle: "border-white/10 bg-white/[.04] text-ar-ink-dim",
} as const

export default function MemoPanel({
  memoMode,
  selectedMark,
  onToggleMemoMode,
  onSelectMark,
}: MemoPanelProps) {
  const t = useTranslations("arcade")
  return (
    <Panel tone="void" tight>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-magenta-2">
          {t("voltorb.memo.title")}
        </span>
        <Button
          variant={memoMode ? "soft" : "neutral"}
          size="sm"
          onClick={onToggleMemoMode}
          aria-pressed={memoMode}
        >
          {memoMode ? t("voltorb.memo.notesOn") : t("voltorb.memo.notesOff")}
        </Button>
      </div>

      <div className="flex gap-1.5">
        {KEYS.map(({ mark, glyph }) => (
          <button
            key={mark}
            type="button"
            onClick={() => onSelectMark(mark)}
            disabled={!memoMode}
            aria-pressed={memoMode && selectedMark === mark}
            aria-label={mark === 0 ? t("voltorb.memo.markVoltorb") : t("voltorb.memo.markX", { mark })}
            className={cn(
              "ar-lift h-[2.375rem] flex-1 rounded-md border font-ar-display text-[0.8125rem]",
              "disabled:pointer-events-none disabled:opacity-50",
              memoMode && selectedMark === mark ? KEY_STATE.active : KEY_STATE.idle,
            )}
          >
            {glyph}
          </button>
        ))}
      </div>

      <p className="mt-2 font-ar-mono text-[0.6875rem] leading-relaxed text-ar-ink-muted">
        {t("voltorb.memo.hint", { bold: "" })}
      </p>
    </Panel>
  )
}
