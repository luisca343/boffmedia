"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useRotomUsername, useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useDungeonPlayerStats, useDungeonRanking } from "../_hooks/queries"
import { BoardLoading, BoardMemo } from "../_components/BoardStatus"
import { BoardSign } from "../_components/BoardSign"
import { MazmorraLeaderboard } from "../_components/MazmorraLeaderboard"
import { MazmorraRecord, MazmorraRuns, MazmorraStrip } from "../_components/MazmorraRecord"

/** How many places the slate asks for. */
const RANKING_LIMIT = 25

/**
 * The slate (basis 520) and the aside (basis 290) plus the gap wrap under 832px of
 * content; the container queries below follow that same width.
 */
const NARROW_ONLY = "hidden [@container(max-width:831px)]:block"
const WIDE_ONLY = "[@container(max-width:831px)]:hidden"

/** La Mazmorra — who has gone deepest, and the reader's own mark and latest runs. */
export default function MazmorraPage() {
  const t = useTranslations("misiones.mazmorra")
  const tStates = useTranslations("misiones.states")
  const uuid = useRotomUuid()
  const username = useRotomUsername()
  const { data: ranking, isLoading, error, refetch } = useDungeonRanking(RANKING_LIMIT)
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useDungeonPlayerStats()

  const runs = stats?.recentRuns ?? []
  const ready = Boolean(uuid) && !statsLoading && !statsError && Boolean(stats) && (Boolean(stats?.mejorPartida) || runs.length > 0)

  /** The mark when there is nothing to engrave: loading, failed, no runs or no linked account. */
  const memo = uuid && statsLoading ? (
    <BoardMemo role="status">{t("loading")}</BoardMemo>
  ) : uuid && statsError ? (
    <BoardMemo role="alert" action={{ label: tStates("retry"), onClick: () => void refetchStats() }}>
      {t("statsError")}
    </BoardMemo>
  ) : (
    <BoardMemo role="status">{uuid ? t("noRuns") : t("signedOut")}</BoardMemo>
  )

  return (
    <div className="flex min-h-full flex-col gap-5 [container-type:inline-size] [@media(max-height:560px)]:gap-3">
      <BoardSign title={t("title")}>
        <p className="ms-etiq">
          <span className="ms-etiq-b">{t("subtitle")}</span>
        </p>
      </BoardSign>

      {/* Wrapped under the slate the mark would sit screens down: it gets one line above it. */}
      <div className={NARROW_ONLY}>{ready && stats ? <MazmorraStrip stats={stats} /> : memo}</div>

      <div className="flex flex-wrap items-start gap-x-[22px] gap-y-5">
        {isLoading ? (
          <div className="min-w-0 flex-[1.7_1_520px]">
            <BoardLoading>{t("loading")}</BoardLoading>
          </div>
        ) : error ? (
          <div className="min-w-0 flex-[1.7_1_520px]">
            <BoardMemo role="alert" action={{ label: tStates("retry"), onClick: () => void refetch() }}>
              {t("error")}
            </BoardMemo>
          </div>
        ) : (
          <MazmorraLeaderboard ranking={ranking ?? []} currentUuid={uuid} limit={RANKING_LIMIT} />
        )}

        <aside className={cn("flex min-w-0 flex-[1_1_290px] flex-col gap-[18px]", !(ready && runs.length > 0) && WIDE_ONLY)}>
          {ready && stats ? (
            <>
              <div className={WIDE_ONLY}>
                <MazmorraRecord stats={stats} />
              </div>
              <MazmorraRuns runs={runs} username={username} />
            </>
          ) : (
            memo
          )}
        </aside>
      </div>
    </div>
  )
}
