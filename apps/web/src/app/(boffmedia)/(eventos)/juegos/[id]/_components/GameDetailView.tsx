"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Empty, ErrorState, Icon, Spinner } from "@boffmedia/ui"
import { EventCard, GameHero, type EventLike } from "@/components/boffmedia/ui/events"
import { useGetGame } from "@/hooks/events/useGetGame"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import { TnFormatBadge } from "@/components/boffmedia/ui/tournaments"
import type { TournamentSummaryApi } from "@/services/api/boffmedia/tournamentsService"

export function GameDetailView({ id }: { id: number }) {
  const t = useTranslations("juegos")
  const { game, isLoading } = useGetGame(id)
  const tTn = useTranslations("torneos")
  // Filtered server-side: the page used to download every event and drop most of them.
  const { events, error: eventsError, refetch: refetchEvents } = useGetEvents({ gameId: id })
  const { tournaments } = useTournaments({ gameId: id })

  const gameEvents = React.useMemo(
    () => ((Array.isArray(events) ? events : []) as EventLike[]).filter((e) => e.gameId == null || e.gameId === id),
    [events, id],
  )
  const gameTournaments = React.useMemo(
    () => tournaments.filter((tn) => tn.status !== "draft" && tn.status !== "cancelled" && (tn.gameId == null || tn.gameId === id)),
    [tournaments, id],
  )

  if (isLoading) {
    return (
      <main className="wrap grid min-h-[60vh] place-items-center">
        <Spinner />
      </main>
    )
  }

  if (!game) {
    return (
      <main className="wrap">
        <Empty icon="alert" title={t("detail.notFound")} lead={t("detail.notFoundLead")}>
          <Button variant="pri" icon="back" href="/juegos">
            {t("detail.back")}
          </Button>
        </Empty>
      </main>
    )
  }

  return (
    <main className="wrap pb-[5.625rem] pt-6">
      <Link
        href="/juegos"
        className="mb-5 inline-flex items-center gap-2 font-mono text-11/none font-semibold uppercase tracking-caps text-txt-dim no-underline transition-colors hover:text-txt"
      >
        <Icon name="back" size={14} /> {t("detail.back")}
      </Link>

      <GameHero game={game} eventCount={gameEvents.length} className="mb-8" />

      <div className="mb-4 flex items-center gap-3">
        <h2 className="text-[clamp(1.5rem,3vw,2.125rem)] text-txt">{t("detail.events")}</h2>
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div>

      {eventsError ? (
        <ErrorState size="panel" title={t("detail.eventsError")} onRetry={() => refetchEvents()} />
      ) : gameEvents.length === 0 ? (
        <p className="font-body text-14 text-txt-dim">{t("detail.noEvents")}</p>
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(21.25rem,100%),1fr))]">
          {gameEvents.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      )}

      {gameTournaments.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="text-[clamp(1.5rem,3vw,2.125rem)] text-txt">{t("detail.tournaments")}</h2>
            <span aria-hidden className="h-px flex-1 bg-line" />
            <span className="font-mono text-10 font-medium uppercase tracking-caps-wide text-txt-dim">{gameTournaments.length}</span>
          </div>
          <div className="grid gap-2.5">
            {gameTournaments.map((tn) => (
              <GameTournamentRow key={tn.id} tn={tn} statusLabel={tTn(`status.${tn.status}`)} playersLabel={tTn("listing.players", { count: tn.participantCount })} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

const TN_EDGE: Record<string, string> = {
  live: "border-l-accent",
  registration: "border-l-ok",
  completed: "border-l-line-2",
}

function GameTournamentRow({ tn, statusLabel, playersLabel }: { tn: TournamentSummaryApi; statusLabel: string; playersLabel: string }) {
  return (
    <Link
      href={`/torneos/${tn.slug}`}
      className={cn(
        "group flex flex-wrap items-center gap-x-5 gap-y-2 border border-solid border-line border-l-4 bg-panel px-5 py-3.5 no-underline cut-tag cut-tag-edge focus-edge",
        "transition-[border-color,background] duration-[140ms] hover:border-accent-line hover:bg-panel-2",
        TN_EDGE[tn.status] ?? "border-l-line-2",
      )}
    >
      <Icon name="trophy" size={18} className="flex-none text-accent" />
      <div className="min-w-0 flex-1 basis-[12rem]">
        <h3 className="truncate text-18/[1.05] text-txt transition-colors group-hover:text-accent-bright">{tn.name}</h3>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-11/none font-medium uppercase tracking-display text-txt-muted">
          <span>{statusLabel}</span>
          <span>{playersLabel}</span>
          {tn.championName && (
            <span className="inline-flex items-center gap-1 text-accent">
              <Icon name="trophy" size={11} />
              {tn.championName}
            </span>
          )}
        </span>
      </div>
      <TnFormatBadge format={tn.format} size="sm" />
      <Icon
        name="chevronRight"
        size={16}
        className="flex-none text-txt-dim transition-[color,transform] duration-[140ms] group-hover:translate-x-1 group-hover:text-accent-bright"
      />
    </Link>
  )
}
