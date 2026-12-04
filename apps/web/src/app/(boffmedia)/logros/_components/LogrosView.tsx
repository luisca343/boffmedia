"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Button, Empty, ErrorState, Icon, SearchInput, Seg, Spinner, StatChip, ToolBar, ToolHeader } from "@boffmedia/ui"
import { AchievementItem, type AchievementLike } from "@/components/boffmedia/ui/events"
import { useGetAchievements } from "@/hooks/events/useGetAchievements"
import { useUserTrophies } from "@/hooks/profile/useProfileStats"
import { useBoffSession } from "@/services/useBoffSession"
import { useFormat } from "@boffmedia/ui/useFormat"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

const BASE_FILTERS = ["all", "achievement", "medal"] as const
const VIEWER_FILTERS = ["earned", "pending"] as const
type Filter = (typeof BASE_FILTERS)[number] | (typeof VIEWER_FILTERS)[number]

/** Achievements and medals live in separate tables, so an id alone can collide. */
const trophyKey = (itemType: string | null | undefined, id: number) => `${itemType === "medal" ? "medal" : "achievement"}:${id}`

export function LogrosView() {
  const t = useTranslations("logros")
  const { number: formatNumber } = useFormat()
  const { achievements, error, isLoading, refetch } = useGetAchievements()
  const { session, status } = useBoffSession()
  const viewerId = session?.user?.id ? Number(session.user.id) : null
  const { trophies } = useUserTrophies(viewerId)
  const [q, setQ] = React.useState("")
  const [filter, setFilter] = React.useState<Filter>("all")

  // The viewer's state per catalogue item. Null until their trophy case has
  // loaded, so nothing reads as «locked» on a guess.
  const mine = React.useMemo(() => {
    if (!trophies) return null
    const m = new Map<string, { earned: boolean; completedAt: string | null }>()
    for (const tr of trophies.trophies ?? []) m.set(trophyKey(tr.itemType, tr.id), { earned: tr.earned, completedAt: tr.completedAt })
    return m
  }, [trophies])

  const list = React.useMemo<AchievementLike[]>(() => {
    const raw = (Array.isArray(achievements) ? achievements : []) as AchievementLike[]
    if (!mine) return raw
    return raw.map((a) => {
      const s = mine.get(trophyKey(a.itemType, a.id))
      return s ? { ...a, earned: s.earned, earnedDate: s.completedAt } : a
    })
  }, [achievements, mine])

  // A viewer filter only makes sense with a viewer; drop back if they sign out.
  const activeFilter: Filter = !mine && (filter === "earned" || filter === "pending") ? "all" : filter

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    return list
      .filter((a) => {
        if (activeFilter === "medal" && a.itemType !== "medal") return false
        if (activeFilter === "achievement" && a.itemType === "medal") return false
        if (activeFilter === "earned" && a.earned !== true) return false
        if (activeFilter === "pending" && a.earned !== false) return false
        if (needle && !`${a.name} ${a.eventName ?? ""}`.toLowerCase().includes(needle)) return false
        return true
      })
      .sort((a, b) => (b.points || 0) - (a.points || 0))
  }, [list, q, activeFilter])

  const totalPoints = React.useMemo(() => list.reduce((n, a) => n + (a.points || 0), 0), [list])
  const filters: Filter[] = mine ? [...BASE_FILTERS, ...VIEWER_FILTERS] : [...BASE_FILTERS]

  return (
    <PageFrame>
      <ToolHeader
        title={t("title")}
        sub={t("lead")}
        meta={
          totalPoints > 0 || trophies ? (
            <>
              {trophies && trophies.totalCount > 0 && (
                <StatChip
                  icon="check"
                  value={`${formatNumber(trophies.earnedCount)}/${formatNumber(trophies.totalCount)}`}
                  label={t("statEarned")}
                  tone="accent"
                />
              )}
              {totalPoints > 0 && (
                <StatChip icon="star" value={formatNumber(totalPoints)} label={t("statPoints")} tone="ok" />
              )}
            </>
          ) : undefined
        }
      />

      {status === "unauthenticated" && (
        <p className="mb-1 mt-4 flex items-start gap-2 border-l-[3px] border-solid border-accent bg-panel px-3.5 py-2.5 font-body text-14/[1.4] text-txt-muted">
          <Icon name="user" size={15} className="mt-0.5 flex-none text-accent" />
          <span className="min-w-0">
            {t.rich("signedOut", {
              link: (chunks) => (
                <Link href="/entrar" className="font-semibold text-accent no-underline hover:text-accent-bright focus-ring">
                  {chunks}
                </Link>
              ),
            })}
          </span>
        </p>
      )}

      <ToolBar note={t("count", { count: filtered.length })}>
        <SearchInput value={q} onChange={setQ} placeholder={t("search")} className="max-w-[22.5rem] flex-1 basis-[15rem]" />
        <div className="max-w-full overflow-x-auto" role="group" aria-label={t("filterLabel")}>
          <Seg
            options={filters.map((f) => ({ value: f, label: t(`filter.${f}`) }))}
            value={activeFilter}
            onChange={(v) => setFilter(v as Filter)}
            className="w-max"
          />
        </div>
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
      ) : filtered.length === 0 ? (
        <Empty icon="star" title={t("empty.title")} lead={t(activeFilter === "earned" ? "empty.leadEarned" : "empty.lead")} />
      ) : (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,26.25rem),1fr))]">
          {filtered.map((a) => (
            <AchievementItem key={trophyKey(a.itemType, a.id)} achievement={a} showEvent />
          ))}
        </div>
      )}
    </PageFrame>
  )
}
