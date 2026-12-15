import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { Feedback, FeedState } from "../_utils/compare"

export interface FeedbackCellProps {
  fb: Feedback
  children: ReactNode
  /** The column name; visible inside the cell on a phone, where the column heads are gone. */
  label: string
}

/** The skin of one verdict. Shared with the legend, so the key and the board always match. */
export const FEED_SKIN: Record<FeedState, string> = {
  hit: "border-[#0c0504] bg-[#5fd08a] text-[#06220f]",
  near: "border-[#0c0504] bg-[#ffc24a] text-[#2a1403]",
  miss: "border-[#4a2a1f] bg-[#2b1712] text-[#f8ead0]",
}

// Colour never carries the verdict alone: the mark in the cell (✓ ↔ ▲ ▼) and a spoken
// line say it too. The ordered attributes speak the direction instead of "no es".
const SPOKEN_KEY: Record<FeedState, string> = {
  hit: "squirdle.feedback.hit",
  near: "squirdle.feedback.near",
  miss: "squirdle.feedback.miss",
}

const SPOKEN_DIR_KEY = {
  up: "squirdle.feedback.dirUp",
  down: "squirdle.feedback.dirDown",
} as const

const MARK = { hit: "✓", near: "↔", up: "▲", down: "▼" } as const

/** One attribute of one guess, judged against the hidden creature. */
export function FeedbackCell({ fb, children, label }: FeedbackCellProps) {
  const t = useTranslations("arcade")
  const mark = fb.state === "hit" ? MARK.hit : fb.state === "near" ? MARK.near : fb.dir ? MARK[fb.dir] : ""
  const spoken = fb.dir ? t(SPOKEN_DIR_KEY[fb.dir]) : t(SPOKEN_KEY[fb.state])

  return (
    <span
      role="cell"
      className={cn(
        "flex min-h-[46px] min-w-0 items-center justify-center gap-[5px] rounded-lg border-2 px-1 py-0.5 text-center leading-[1.1]",
        "arq-699:min-h-[50px] arq-699:flex-col arq-699:gap-px arq-699:px-0.5 arq-699:py-[3px]",
        "arw-1100:min-h-[44px] arw-1800:min-h-[38px]",
        FEED_SKIN[fb.state],
      )}
    >
      <small className="hidden font-ar-mono text-[10.5px] arq-699:block">{label}</small>
      <b className="min-w-0 break-words font-ar text-[14px] arq-699:text-[12.5px]">{children}</b>
      <i
        aria-hidden
        className={cn(
          "text-[12px] not-italic leading-none arq-699:text-[10px]",
          fb.state === "miss" && "text-[13px] text-[#ffc24a] arq-699:text-[10px]",
        )}
      >
        {mark}
      </i>
      <span className="sr-only">
        {label}: {spoken}
      </span>
    </span>
  )
}
