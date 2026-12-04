"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Empty, ErrorState, IconButton, Pagination, SearchInput, Seg, Spinner, StatChip, ToolBar, ToolHeader } from "@boffmedia/ui"
import { useGetLeaderboards } from "@/hooks/events/useGetLeaderboards"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useBoffSession } from "@/services/useBoffSession"
import { RankedHeader, RankedRow, standings, type RankedMetric } from "@/components/boffmedia/ui/community"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

const PER_PAGE = 12

type SortKey = "points" | "medals" | "achievements"

interface LeaderRowData {
  participantId?: number
  userId?: number
  nickname: string
  handle?: string | null
  avatar?: string | null
  totalPoints: number
  medalCount: number
  achievementCount: number
}

const METRIC: Record<SortKey, (e: LeaderRowData) => number> = {
  points: (e) => Number(e.totalPoints) || 0,
  medals: (e) => Number(e.medalCount) || 0,
  achievements: (e) => Number(e.achievementCount) || 0,
}

const rowId = (e: LeaderRowData) => `lb-${e.participantId ?? e.userId ?? e.nickname}`

export function LeaderboardView() {
  const t = useTranslations("leaderboard")
  const { number: formatPoints } = useFormat()
  const { session } = useBoffSession()
  const viewerId = session?.user?.id ? Number(session.user.id) : null
  const { leaderboards, error, isLoading, refetch } = useGetLeaderboards()
  const [q, setQ] = React.useState("")
  const [sort, setSort] = React.useState<SortKey>("points")
  const [desc, setDesc] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const [jumpTo, setJumpTo] = React.useState<string | null>(null)

  const all = React.useMemo(() => (Array.isArray(leaderboards) ? leaderboards : []) as LeaderRowData[], [leaderboards])

  // Rank = true standing under the active metric over the WHOLE board, before
  // the search filter. The direction toggle only flips the display order.
  const { ranks, sorted } = React.useMemo(() => {
    const ranks = standings(all, METRIC[sort])
    const dir = desc ? 1 : -1
    const sorted = [...all].sort(
      (a, b) => ((ranks.get(a) ?? 0) - (ranks.get(b) ?? 0)) * dir || (a.nickname || "").localeCompare(b.nickname || ""),
    )
    return { ranks, sorted }
  }, [all, sort, desc])

  const rows = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle ? sorted.filter((e) => (e.nickname || "").toLowerCase().includes(needle)) : sorted
  }, [sorted, q])

  // Any change to what is listed starts back at page 1 — done in the handlers,
  // not an effect, so «go to my position» can set its own page in the same tick.
  const onSearch = (v: string) => {
    setQ(v)
    setPage(1)
  }

  const total = rows.length
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE))
  const clampedPage = Math.min(page, pageCount)
  const start = (clampedPage - 1) * PER_PAGE
  const pageRows = rows.slice(start, start + PER_PAGE)

  const me = viewerId != null ? all.find((e) => Number(e.userId) === viewerId) ?? null : null
  const meOnPage = me != null && pageRows.includes(me)

  // After «go to my position» lands on the right page, bring the row into view.
  React.useEffect(() => {
    if (!jumpTo) return
    const el = document.getElementById(jumpTo)
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" })
      setJumpTo(null)
    }
  }, [jumpTo, clampedPage, q])

  function jumpToMe() {
    if (!me) return
    const idx = sorted.indexOf(me)
    setQ("")
    setPage(Math.floor(idx / PER_PAGE) + 1)
    setJumpTo(rowId(me))
  }

  const metricsFor = (e: LeaderRowData): RankedMetric[] => [
    { key: "points", value: formatPoints(METRIC.points(e)), label: t("sort.points"), active: sort === "points" },
    { key: "medals", value: METRIC.medals(e), label: t("sort.medals"), active: sort === "medals", wide: true },
    { key: "achievements", value: METRIC.achievements(e), label: t("sort.achievements"), active: sort === "achievements", wide: true },
  ]

  const headerMetrics = [
    { key: "points", label: t("sort.points"), active: sort === "points" },
    { key: "medals", label: t("sort.medals"), active: sort === "medals", wide: true },
    { key: "achievements", label: t("sort.achievements"), active: sort === "achievements", wide: true },
  ]

  const renderRow = (e: LeaderRowData, opts?: { pinned?: boolean }) => (
    <RankedRow
      key={rowId(e)}
      id={opts?.pinned ? undefined : rowId(e)}
      rank={ranks.get(e) ?? 0}
      name={e.nickname}
      handle={e.handle}
      avatarUrl={e.avatar}
      metrics={metricsFor(e)}
      isYou={me === e}
      youLabel={t("you")}
    />
  )

  return (
    <PageFrame>
      <ToolHeader
        title={t("title")}
        sub={t("lead")}
        meta={<StatChip icon="users" value={all.length} label={t("statPlayers")} />}
      />

      {/* Nothing to search or sort on an empty board — the empty state stands alone. */}
      {(isLoading || error || all.length > 0) && (
        <ToolBar note={q.trim() ? t("results", { count: total }) : t("count", { count: total })}>
          <SearchInput value={q} onChange={onSearch} placeholder={t("search")} className="max-w-[22.5rem] flex-1 basis-[15rem]" />
          <Seg
            options={[
              { value: "points", label: t("sort.points") },
              { value: "medals", label: t("sort.medals") },
              { value: "achievements", label: t("sort.achievements") },
            ]}
            value={sort}
            onChange={(v) => {
              setSort(v as SortKey)
              setPage(1)
            }}
          />
          <IconButton
            name="chevronDown"
            label={t("sortDir")}
            onClick={() => {
              setDesc((d) => !d)
              setPage(1)
            }}
            className={cn("transition-transform duration-[140ms]", !desc && "rotate-180")}
          />
        </ToolBar>
      )}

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
      ) : all.length === 0 ? (
        <Empty icon="trophy" title={t("none.title")} lead={t("none.lead")}>
          <Button variant="pri" icon="trophy" href="/eventos">
            {t("none.cta")}
          </Button>
        </Empty>
      ) : (
        <>
          {me && !meOnPage && (
            <div className="mb-3 border border-solid border-accent-line bg-panel cut-corner cut-corner-edge [--cut-line:var(--accent-line)]">
              <div className="flex items-center justify-between gap-3 border-b border-solid border-line px-[1.125rem] py-2">
                <span className="font-mono text-10 font-semibold uppercase tracking-caps-wide text-accent">{t("yourPosition")}</span>
                <button
                  type="button"
                  onClick={jumpToMe}
                  className="-my-1 py-1 font-mono text-10 font-semibold uppercase tracking-caps text-txt-muted transition-colors duration-[140ms] hover:text-accent-bright focus-ring"
                >
                  {t("jumpToMe")}
                </button>
              </div>
              <div role="table" aria-label={t("yourPosition")}>{renderRow(me, { pinned: true })}</div>
            </div>
          )}

          {total === 0 ? (
            <Empty icon="search" title={t("empty.title")} lead={t("empty.lead")} />
          ) : (
            <div role="table" aria-label={t("title")} className="border border-solid border-line bg-panel cut-corner cut-corner-edge">
              <RankedHeader rankLabel={t("col.rank")} playerLabel={t("col.player")} metrics={headerMetrics} />
              {pageRows.map((e) => renderRow(e))}
            </div>
          )}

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
