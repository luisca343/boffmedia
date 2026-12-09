"use client"

import { useTranslations } from "next-intl"
import type { DungeonRankingEntry } from "@boffmedia/shared"
import { cn } from "@/lib/utils"
import { BoardMemo } from "./BoardStatus"

/** Medal inks for the first three places, read off the chalk. */
const MEDAL = ["#E9C46A", "#D8D4C8", "#D9925E"] as const

/** The Completadas column is the first to go when the board is narrow. */
const NARROW_HIDE = "[@media(max-width:1000px)]:hidden"

/** Fastest completed run, or a dash for a player who has never finished one. */
export function formatClearTime(ms: number | null): string {
  if (!ms) return "—"
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n: number) => n.toString().padStart(2, "0")
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}

/**
 * The dungeon leaderboard, chalked on a slate in a wooden frame. The top three
 * get a ringed place and the reader's own row is circled in gold. The visual column
 * heads are aria-hidden; each cell carries its own screen-reader label instead.
 */
export function MazmorraLeaderboard({
  ranking,
  currentUuid,
  limit,
}: {
  ranking: DungeonRankingEntry[]
  currentUuid: string | null
  /** The size of the page asked for: a full page means there may be more below it. */
  limit: number
}) {
  const t = useTranslations("misiones.mazmorra.leaderboard")

  if (ranking.length === 0) {
    return <BoardMemo role="status">{t("empty")}</BoardMemo>
  }

  const count = ranking.length >= limit ? t("top", { count: ranking.length }) : t("count", { count: ranking.length })

  return (
    <section aria-label={t("label")} className="ms-wood ms-marco-tiza min-w-0 flex-[1.7_1_520px]">
      <span aria-hidden="true" className="ms-clavo" style={{ top: 3, left: 3 }} />
      <span aria-hidden="true" className="ms-clavo" style={{ top: 3, right: 3 }} />
      <span aria-hidden="true" className="ms-clavo" style={{ bottom: 3, left: 3 }} />
      <span aria-hidden="true" className="ms-clavo" style={{ bottom: 3, right: 3 }} />

      <div className="ms-pizarra">
        <h2 className="px-1.5 pb-1 font-ms-script text-[27px] font-bold leading-[1.05] text-ms-foco underline decoration-ms-foco/50 decoration-2 underline-offset-[5px]">
          {t("title")} <span className="inline-block align-baseline text-[21px] text-[#D9D5C8] no-underline">· {count}</span>
        </h2>

        <div
          aria-hidden="true"
          className="flex items-center gap-3 px-2 py-1.5 font-ms-sign text-xs font-bold uppercase tracking-[.12em] text-ms-tiza-suave"
        >
          <span className="w-[58px]">{t("columns.rank")}</span>
          <span className="flex-1">{t("columns.player")}</span>
          <span className="w-[70px] text-right">{t("columns.floors")}</span>
          <span className={cn("w-24 text-right", NARROW_HIDE)}>{t("columns.clears")}</span>
          <span className="w-[84px] text-right">{t("columns.bestTime")}</span>
        </div>

        <ol className="flex flex-col">
          {ranking.map((entry, index) => {
            const mine = currentUuid !== null && entry.uuid === currentUuid
            const prev = ranking[index - 1]
            const afterMine = prev !== undefined && currentUuid !== null && prev.uuid === currentUuid
            const medal = entry.rank >= 1 && entry.rank <= 3 ? MEDAL[entry.rank - 1] : null
            return (
              <li
                key={entry.uuid}
                className={cn(
                  "flex min-h-[37px] items-center gap-3 border-t-[1.5px] border-dashed border-ms-tiza-texto/40 px-2",
                  afterMine && "border-t-transparent",
                  mine && "-mx-0.5 my-0.5 rounded-[14px_9px_16px_8px/9px_15px_8px_14px] border-2 border-solid border-ms-foco bg-ms-foco/[.09]",
                )}
              >
                <span className="flex w-[58px]">
                  <span className="sr-only">{t("columns.rank")}: </span>
                  <span
                    className="box-border flex h-[30px] min-w-[30px] items-center justify-center rounded-full px-1 font-ms-script text-2xl font-bold leading-none"
                    style={{ color: medal ?? "#F1EEE4", boxShadow: medal ? `inset 0 0 0 2px ${medal}` : "none" }}
                  >
                    {entry.rank}
                  </span>
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-[27px] w-[27px] flex-none items-center justify-center rounded-[5px_4px_6px_3px] border-[1.5px] border-ms-tiza-texto/70 font-ms-script text-[19px] font-bold text-ms-tiza-texto"
                  >
                    {entry.nombre.charAt(0).toUpperCase()}
                  </span>
                  <span className="sr-only">{t("columns.player")}: </span>
                  <span className="min-w-0 truncate pr-1 font-ms-script text-[25px] font-bold leading-none [@media(max-width:1000px)]:text-[22px]">
                    {entry.nombre}
                  </span>
                  {mine && (
                    <span className="rounded-[2px] bg-ms-foco px-[7px] py-0.5 font-ms-sign text-xs font-bold uppercase tracking-[.12em] text-ms-tinta">
                      {t("you")}
                    </span>
                  )}
                </span>
                <span className="w-[70px] text-right font-ms-script text-[27px] font-bold leading-none">
                  <span className="sr-only">{t("columns.floors")}: </span>
                  {entry.mejorPisos}
                </span>
                <span className={cn("w-24 text-right font-ms-script text-[21px] font-bold leading-none text-ms-tiza-suave", NARROW_HIDE)}>
                  <span className="sr-only">{t("columns.clears")}: </span>
                  {t("clears", { done: entry.completadas, total: entry.partidas })}
                </span>
                <span className="w-[84px] text-right font-ms-script text-[23px] font-bold leading-none">
                  <span className="sr-only">{t("columns.bestTime")}: </span>
                  {formatClearTime(entry.mejorTiempoMs)}
                </span>
              </li>
            )
          })}
        </ol>

        <p className="px-2 pb-[3px] pt-[5px] text-[15px] italic text-ms-tiza-suave">{t("footnote")}</p>
      </div>

      <div aria-hidden="true" className="ms-repisa">
        <span className="ms-tiza" />
        <span className="ms-tiza" style={{ left: 86, width: 22, background: "#E9C46A", transform: "rotate(-9deg)" }} />
      </div>
    </section>
  )
}
