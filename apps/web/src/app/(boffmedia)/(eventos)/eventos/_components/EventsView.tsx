"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, ErrorState, SearchInput, Seg, Spinner, ToolBar, ToolHeader } from "@boffmedia/ui"
import { useEventsPaged } from "@/hooks/events/useGetEvents"
import { EventCard, eventStatus, type EventLike, type EventStatus } from "@/components/boffmedia/ui/events"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

const FILTERS = ["all", "active", "upcoming", "completed"] as const
type Filter = (typeof FILTERS)[number]
const ORDER: Record<EventStatus, number> = { active: 0, upcoming: 1, completed: 2 }

export function EventsView() {
  const t = useTranslations("events")
  // Paged, not the whole table: this list is the hot one and used to render
  // every event the server owned on first paint (audit W3). Search and the
  // status filter still run over what is LOADED — "load more" is what reaches
  // the rest, which is why the count note reads off `sorted`.
  const { events, error, isLoading, refetch, hasMore, isLoadingMore, loadMore } = useEventsPaged()
  const [q, setQ] = React.useState("")
  const [filter, setFilter] = React.useState<Filter>("all")

  const sorted = React.useMemo(() => {
    const list = (Array.isArray(events) ? events : []) as EventLike[]
    const needle = q.trim().toLowerCase()
    return list
      .filter((e) => {
        if (filter !== "all" && eventStatus(e) !== filter) return false
        if (needle && !`${e.title} ${e.gameName ?? ""}`.toLowerCase().includes(needle)) return false
        return true
      })
      .sort((a, b) => {
        const d = ORDER[eventStatus(a)] - ORDER[eventStatus(b)]
        if (d) return d
        // Undated events sort last within their status group.
        const ta = a.startDate ? new Date(a.startDate).getTime() : -Infinity
        const tb = b.startDate ? new Date(b.startDate).getTime() : -Infinity
        return tb - ta
      })
  }, [events, q, filter])

  return (
    <PageFrame>
      <ToolHeader title={t("title")} sub={t("lead")} />

      {/* No total from the paged API: while more pages exist the note says how
          many are LOADED, not how many there are. */}
      <ToolBar note={hasMore ? t("countLoaded", { count: sorted.length }) : t("count", { count: sorted.length })}>
        <SearchInput value={q} onChange={setQ} placeholder={t("search")} className="max-w-[22.5rem] flex-1 basis-[15rem]" />
        <div className="max-w-full overflow-x-auto">
          <Seg
            options={FILTERS.map((f) => ({ value: f, label: t(`filter.${f}`) }))}
            value={filter}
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
      ) : sorted.length === 0 ? (
        <Empty icon="calendar" title={t("empty.title")} lead={t("empty.lead")} />
      ) : (
        <>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(21.25rem,1fr))] max-[720px]:grid-cols-1">
            {sorted.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
          {hasMore && (
            <div className="mt-6 grid place-items-center">
              <Button icon="plus" loading={isLoadingMore} onClick={loadMore}>
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </PageFrame>
  )
}
