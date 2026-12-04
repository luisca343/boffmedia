"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Empty, ErrorState, IconButton, Pagination, SearchInput, Seg, Spinner, StatChip, ToolBar, ToolHeader } from "@boffmedia/ui"
import { useGetLeaderboards } from "@/hooks/events/useGetLeaderboards"
import { useFormat } from "@boffmedia/ui/useFormat"
import { LeaderRow, type LeaderRowData, type SortKey } from "./LeaderRow"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

const PER_PAGE = 12

const METRIC: Record<SortKey, (e: LeaderRowData) => number> = {
  points: (e) => Number(e.totalPoints) || 0,
  medals: (e) => Number(e.medalCount) || 0,
  achievements: (e) => Number(e.achievementCount) || 0,
}

export function LeaderboardView() {
  const t = useTranslations("leaderboard")
  const { number: formatPoints } = useFormat()
  const { leaderboards, error, isLoading, refetch } = useGetLeaderboards()
  const [q, setQ] = React.useState("")
  const [sort, setSort] = React.useState<SortKey>("points")
  const [desc, setDesc] = React.useState(true)
  const [page, setPage] = React.useState(1)

  const rows = React.useMemo(() => {
    const list = (Array.isArray(leaderboards) ? leaderboards : []) as LeaderRowData[]
    const needle = q.trim().toLowerCase()
    const filtered = needle ? list.filter((e) => (e.nickname || "").toLowerCase().includes(needle)) : [...list]
    const dir = desc ? -1 : 1
    filtered.sort((a, b) => (METRIC[sort](a) - METRIC[sort](b)) * dir)
    return filtered
  }, [leaderboards, q, sort, desc])

  React.useEffect(() => setPage(1), [q, sort, desc])

  const total = rows.length
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE))
  const clampedPage = Math.min(page, pageCount)
  const start = (clampedPage - 1) * PER_PAGE
  const pageRows = rows.slice(start, start + PER_PAGE)

  const labels = { points: t("sort.points"), medals: t("sort.medals"), achievements: t("sort.achievements") }

  return (
    <PageFrame>
      <ToolHeader
        title={t("title")}
        sub={t("lead")}
        meta={<StatChip icon="users" value={total} label={t("statPlayers")} />}
      />

      <ToolBar note={t("count", { count: total })}>
        <SearchInput value={q} onChange={setQ} placeholder={t("search")} className="max-w-[22.5rem] flex-1 basis-[15rem]" />
        <Seg
          options={[
            { value: "points", label: t("sort.points") },
            { value: "medals", label: t("sort.medals") },
            { value: "achievements", label: t("sort.achievements") },
          ]}
          value={sort}
          onChange={(v) => setSort(v as SortKey)}
        />
        <IconButton
          name="chevronDown"
          label={t("sortDir")}
          onClick={() => setDesc((d) => !d)}
          className={cn("transition-transform duration-[140ms]", !desc && "rotate-180")}
        />
      </ToolBar>

      {isLoading ? (
        <div className="grid min-h-[40vh] place-items-center">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState title={t("error.title")}>
          <Button icon="refresh" onClick={() => refetch()}>
            {t("error.retry")}
          </Button>
        </ErrorState>
      ) : total === 0 ? (
        <Empty icon="search" title={t("empty.title")} lead={t("empty.lead")} />
      ) : (
        <>
          <div className=" border border-solid border-line bg-panel cut-corner cut-corner-edge">
            {pageRows.map((e, i) => (
              <LeaderRow
                key={(e as { participantId?: number }).participantId ?? start + i}
                position={start + i + 1}
                entry={e}
                activeSort={sort}
                labels={labels}
                formatPoints={formatPoints}
              />
            ))}
          </div>

          {pageCount > 1 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-11 font-medium tracking-display text-txt-dim">
                {t("showing", { from: start + 1, to: Math.min(start + PER_PAGE, total), total })}
              </span>
              <Pagination page={clampedPage} total={pageCount} onChange={setPage} />
            </div>
          )}
        </>
      )}
    </PageFrame>
  )
}
