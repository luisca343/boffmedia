"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Empty, ErrorState, Icon, SearchInput, Spinner, ToolBar, ToolHeader } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { DkSeg } from "@/components/boffmedia/ui/tools/datakit"
import { TnSummaryCard, sortTournaments } from "@/components/boffmedia/ui/tournaments"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import type { TournamentSummaryApi } from "@/services/api/boffmedia/tournamentsService"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

type Filter = "all" | "live" | "registration" | "completed"

export function TorneosView() {
  const t = useTranslations("torneos")
  const { tournaments, isLoading, error, refetch } = useTournaments()
  const [filter, setFilter] = useState<Filter>("all")
  const [query, setQuery] = useState("")

  const visible = useMemo(
    () => tournaments.filter((x) => x.status !== "draft" && x.status !== "cancelled"),
    [tournaments],
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    // Live first, then what you can still join, then the archive — the order
    // carries the grouping, the status badge on each card names it.
    return sortTournaments(
      visible
        .filter((x) => (filter === "all" ? true : x.status === filter))
        .filter(
          (x) =>
            q === "" ||
            x.name.toLowerCase().includes(q) ||
            (x.gameTitle?.toLowerCase().includes(q) ?? false),
        ),
    )
  }, [visible, filter, query])

  const filtered = filter !== "all" || query.trim() !== ""

  return (
    <PageFrame>
      <ToolHeader title={t("listing.title")} sub={t("listing.subtitle")} />

      <ToolBar note={!isLoading && !error ? t("listing.count", { count: shown.length }) : undefined}>
        <div className="max-w-full overflow-x-auto">
          <DkSeg
            size="sm"
            value={filter}
            onChange={(v) => setFilter(v as Filter)}
            ariaLabel={t("listing.filterAriaLabel")}
            className="w-max"
            options={[
              { value: "all", label: t("listing.filterAll") },
              { value: "live", label: t("listing.filterLive") },
              { value: "registration", label: t("listing.filterRegistration") },
              { value: "completed", label: t("listing.filterCompleted") },
            ]}
          />
        </div>
        <SearchInput
          size="sm"
          value={query}
          onChange={setQuery}
          placeholder={t("listing.searchPlaceholder")}
          ariaLabel={t("listing.searchAriaLabel")}
          className="min-w-[11.25rem] max-w-[22.5rem] flex-1 basis-[15rem]"
        />
      </ToolBar>

      {isLoading ? (
        <div className="grid place-items-center py-24">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState title={t("listing.loadError")} onRetry={() => refetch()} />
      ) : shown.length === 0 ? (
        filtered && visible.length > 0 ? (
          <Empty icon="search" title={t("listing.noMatchTitle")} lead={t("listing.noMatchLead")} />
        ) : (
          <Empty icon="trophy" title={t("listing.empty")} lead={t("listing.emptyLead")} />
        )
      ) : (
        <CardGrid list={shown} />
      )}
    </PageFrame>
  )
}

function CardGrid({ list }: { list: TournamentSummaryApi[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((x) => (
        <TnSummaryCard key={x.id} tn={x} />
      ))}
    </div>
  )
}
