"use client"

import { useSearchParams } from "next/navigation"
import { useSession } from "next-auth/react"
import { useMyTournaments } from "@/hooks/tournaments/useMyTournaments"
import { tnPhaseOfLife } from "@/components/boffmedia/ui/tournaments/tn-status"
import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { Empty, ErrorState, Button, Select, SearchInput, LoadingState, ToolBar, ToolHeader, Seg } from "@boffmedia/ui"
import { TnSummaryCard, sortTournaments } from "@/components/boffmedia/ui/tournaments"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import type { TournamentSummaryApi } from "@/services/api/boffmedia/tournamentsService"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

export function TorneosView() {
  const t = useTranslations("torneos")
  const { status } = useSession()
  const mine = useMyTournaments()
  const list = useTournaments()
  const params = useSearchParams()
  const filter = params.get("status") ?? "all"
  const query = params.get("q") ?? ""
  const game = params.get("game") ?? ""
  const vgc = params.get("mode") === "vgc"
  const onlyMine = params.get("mine") === "1" && status === "authenticated"
  const { tournaments, isLoading, error, refetch } = onlyMine ? mine : list
  const [limit, setLimit] = useState(24)
  const change = (key: string, value: string) => {
    const url = new URL(window.location.href)
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
    window.history.replaceState(null, "", url)
    setLimit(24)
  }

  const visible = useMemo(
    () => tournaments.filter((x) => x.status !== "draft" && x.status !== "cancelled"),
    [tournaments],
  )

  const games = Array.from(new Set(visible.flatMap(x => x.gameTitle ? [x.gameTitle] : []))).sort()
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    // Live first, then what you can still join, then the archive — the order
    // carries the grouping, the status badge on each card names it.
    return sortTournaments(
      visible
        .filter(x => filter === "all" || tnPhaseOfLife(x.status, x.registrationOpen) === filter)
        .filter(x => !game || x.gameTitle === game)
        .filter(x => !vgc || /\bvgc\b/i.test([x.name, x.gameTitle, ...(x.phaseNames ?? [])].join(" ")))
        .filter(
          (x) =>
            q === "" ||
            x.name.toLowerCase().includes(q) ||
            x.phaseNames?.some(name => name.toLowerCase().includes(q)) ||
            (x.gameTitle?.toLowerCase().includes(q) ?? false),
        ),
    )
  }, [visible, filter, query, game, vgc])

  const filtered = game !== "" || vgc || onlyMine || filter !== "all" || query.trim() !== ""

  return (
    <PageFrame>
      <ToolHeader title={t("listing.title")} description={t("listing.subtitle")} />

      <ToolBar note={!isLoading && !error ? t("listing.count", { count: shown.length }) : undefined}>
        <div className="max-w-full overflow-x-auto">
          <Seg
            size="sm"
            value={filter}
            onChange={(v) => change("status", v === "all" ? "" : v)}
            aria-label={t("listing.filterAriaLabel")}
            className="w-max"
            options={[
              { value: "all", label: t("listing.filterAll") },
              { value: "live", label: t("listing.filterLive") },
              { value: "registration", label: t("listing.filterRegistration") },
              { value: "upcoming", label: t("listing.upcoming") },
              { value: "completed", label: t("listing.filterCompleted") },
            ]}
          />
        </div>
        <SearchInput
          size="sm"
          value={query}
          onChange={(v) => change("q", v)}
          placeholder={t("listing.searchPlaceholder")}
          aria-label={t("listing.searchAriaLabel")}
          className="min-w-[11.25rem] max-w-[22.5rem] flex-1 basis-[15rem]"
        />
      </ToolBar>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {status === "authenticated" && (
          <Button size="sm" variant={onlyMine ? "pri" : "default"} aria-pressed={onlyMine} onClick={() => change("mine", onlyMine ? "" : "1")}>{t("listing.mine")}</Button>
        )}
        <Button size="sm" variant={vgc ? "pri" : "default"} aria-pressed={vgc} onClick={() => change("mode", vgc ? "" : "vgc")}>{t("listing.vgc")}</Button>
        <Select value={game} aria-label={t("listing.games")} options={[{ value: "", label: t("listing.games") }, ...games.map(title => ({ value: title, label: title }))]} onChange={v => change("game", v)} />
        <Button size="sm" href="/torneos/circuito">{t("listing.circuit")}</Button>
        {vgc && <Button size="sm" href="/pokemon/vgc">{t("listing.tools")}</Button>}
        {filtered && <Button size="sm" variant="ghost" onClick={() => { window.history.replaceState(null, "", "/torneos"); setLimit(24) }}>{t("listing.clear")}</Button>}
      </div>
      {isLoading ? (
        <LoadingState size="page" />
      ) : error ? (
        <ErrorState title={t("listing.loadError")} onRetry={() => refetch()} />
      ) : shown.length === 0 ? (
        filtered ? (
          <Empty icon="search" title={t("listing.noMatchTitle")} description={t("listing.noMatchLead")} />
        ) : (
          <Empty icon="trophy" title={t("listing.empty")} description={t("listing.emptyLead")} />
        )
      ) : (
        <>
          <CardGrid list={shown.slice(0, limit)} />
          {shown.length > limit && <div className="mt-5 text-center"><Button onClick={() => setLimit(n => n + 24)}>{t("listing.more")}</Button></div>}
        </>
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
