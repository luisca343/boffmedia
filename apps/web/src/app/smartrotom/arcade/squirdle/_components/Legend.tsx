import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { FeedState } from "../_utils/compare"
import { FEED_SKIN } from "./FeedbackCell"

/** How to read the board: the four marks a cell can carry. Same skins as the board. */
export function Legend() {
  const t = useTranslations("arcade")
  const rows: { state: FeedState; mark: string; text: string; miss?: boolean }[] = [
    { state: "hit", mark: "✓", text: t("squirdle.legend.hit") },
    { state: "near", mark: "↔", text: t("squirdle.legend.near") },
    { state: "miss", mark: "▲", text: t("squirdle.legend.up"), miss: true },
    { state: "miss", mark: "▼", text: t("squirdle.legend.down"), miss: true },
  ]

  return (
    <ul
      aria-label={t("squirdle.legend.title")}
      className="m-0 grid list-none gap-1.5 p-0 font-ar text-[13px] text-[#e2c9a0] arq-1099:grid-cols-2 arq-699:grid-cols-1"
    >
      {rows.map((row) => (
        <li key={row.mark} className="flex items-center gap-2">
          <i
            aria-hidden
            className={cn(
              "grid h-6 w-6 shrink-0 place-items-center rounded-[5px] border-2 text-[12px] not-italic leading-none",
              FEED_SKIN[row.state],
              row.miss && "text-[#ffc24a]",
            )}
          >
            {row.mark}
          </i>
          {row.text}
        </li>
      ))}
    </ul>
  )
}
