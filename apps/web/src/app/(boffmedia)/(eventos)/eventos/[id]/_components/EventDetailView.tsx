"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Badge, Button, ConfirmDialog, Empty, ErrorState, Icon, Panel, Spinner, toast } from "@boffmedia/ui"
import { AchievementItem, EventBanner, formatEventDate, type AchievementLike, type EventLike } from "@/components/boffmedia/ui/events"
import { RankedRow, standings } from "@/components/boffmedia/ui/community"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useGetEvent } from "@/hooks/events/useGetEvent"
import type { EventModules } from "@boffmedia/shared"
import { useGetEventAchievements } from "@/hooks/events/useGetEventAchievements"
import { useGetLeaderboard } from "@/hooks/events/useGetLeaderboard"
import { useCurrentParticipant } from "@/hooks/events/useCurrentParticipant"
import { useParticipantProgress } from "@/hooks/events/useParticipantProgress"
import { useBoffSession } from "@/services/useBoffSession"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { RandomlockeSection } from "./RandomlockeSection"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import { TnSummaryCard, sortTournaments } from "@/components/boffmedia/ui/tournaments"

/** Rows the side panel shows. The endpoint has no pagination (see the hook), so
 *  this bounds the render, not the response. */
const LEADERBOARD_PREVIEW = 10

interface BoardRow {
  participantId?: number
  userId?: number
  nickname: string
  handle?: string | null
  avatar?: string | null
  totalPoints?: number
}

export function EventDetailView({ id }: { id: number }) {
  const t = useTranslations("events")
  const tLb = useTranslations("leaderboard")
  const { number: formatNumber } = useFormat()
  const { event, isLoading, error: eventError, notFound, refetch: refetchEvent } = useGetEvent(id)
  const { achievements, error: achError, refetch: refetchAch } = useGetEventAchievements(id)
  // The whole board (the endpoint is unpaginated anyway): the viewer's own row
  // can sit below the preview, and «your rank» must come from the real list.
  const { leaderboard, error: lbError, refetch: refetchLb } = useGetLeaderboard(id)
  const {
    isParticipating,
    status: memberStatus,
    activeCount,
    participants,
    refetch: refetchParts,
  } = useCurrentParticipant(id)
  const { session } = useBoffSession()
  const viewerId = session?.user?.id ? Number(session.user.id) : null
  // The progress endpoint wants the `participants.id` (the row's
  // `participantId`), not the event_participants row id.
  const viewerRow = isParticipating && viewerId != null
    ? (participants ?? []).find((p) => Number(p.userId) === viewerId)
    : undefined
  const viewerParticipantId = (viewerRow as { participantId?: number } | undefined)?.participantId ?? null
  const { progress } = useParticipantProgress(id, viewerParticipantId)
  const [joining, setJoining] = React.useState(false)
  // Guards join/leave against a double click landing two requests. Declared
  // with the other hooks: the early returns below must not skip it.
  const inFlight = React.useRef(false)
  const [confirmLeave, setConfirmLeave] = React.useState(false)

  if (isLoading) {
    return (
      <main className="wrap grid min-h-[60vh] place-items-center">
        <Spinner />
      </main>
    )
  }

  if (eventError && !notFound) {
    return (
      <main className="wrap">
        <ErrorState title={t("detail.loadError")} onRetry={() => refetchEvent()}>
          <Button variant="ghost" icon="back" href="/eventos">
            {t("detail.back")}
          </Button>
        </ErrorState>
      </main>
    )
  }

  if (!event) {
    return (
      <main className="wrap">
        <Empty icon="alert" title={t("detail.notFound")} lead={t("detail.notFoundLead")}>
          <Button variant="pri" icon="back" href="/eventos">
            {t("detail.back")}
          </Button>
        </Empty>
      </main>
    )
  }

  const rawAch = (Array.isArray(achievements) ? achievements : []) as AchievementLike[]
  // With the viewer's progress loaded, every achievement is either earned or
  // not — an absent row means no progress yet. Otherwise the list stays neutral.
  const ach: AchievementLike[] = progress
    ? rawAch.map((a) => {
        const p = progress.get(a.id)
        const max = p?.max ?? (a as { maxProgress?: number | null }).maxProgress ?? null
        return {
          ...a,
          earned: p?.completed === true,
          earnedDate: p?.completedAt ?? null,
          progress: max && max > 1 ? { current: Math.min(p?.current ?? 0, max), max } : null,
        }
      })
    : rawAch
  const earnedCount = progress ? ach.filter((a) => a.earned).length : 0
  const earnedPoints = progress ? ach.reduce((n, a) => n + (a.earned ? a.points || 0 : 0), 0) : 0
  const boardRows = (Array.isArray(leaderboard) ? leaderboard : []) as BoardRow[]
  const boardRanks = standings(boardRows, (p) => Number(p.totalPoints) || 0)
  const fullBoard = [...boardRows].sort((a, b) => (boardRanks.get(a) ?? 0) - (boardRanks.get(b) ?? 0))
  const board = fullBoard.slice(0, LEADERBOARD_PREVIEW)
  const isViewer = (p: BoardRow) => viewerId != null && Number(p.userId) === viewerId
  const viewerBoardRow = fullBoard.find(isViewer)
  const viewerRank = viewerBoardRow ? boardRanks.get(viewerBoardRow) ?? null : null
  const viewerBelowPreview = viewerBoardRow != null && !board.includes(viewerBoardRow)
  // The public count from the event itself — the participants list behind
  // `activeCount` is only fetched for a signed-in viewer, so it read 0 to
  // everyone else.
  const count = (event as EventLike).participantCount ?? activeCount
  const gameId = (event as EventLike).gameId
  const gameName = (event as EventLike).gameName
  const joined = isParticipating

  async function handleJoin() {
    // A ref, not the `joining` state: setState is async, so two clicks in the
    // same tick both read `joining === false` and both reach the network.
    if (inFlight.current) return
    inFlight.current = true
    setJoining(true)
    try {
      const res = await EventsService.joinEvent(id, {})
      if (res.success) {
        toast.success(t("detail.participating"))
        refetchParts()
        refetchEvent()
      } else {
        // `error` is the machine code (HTTP_EXCEPTION) — never renderable.
        // Only `userMessage` is the server's user-facing Spanish copy.
        toast.error(res.userMessage || t("error.title"))
      }
    } catch {
      toast.error(t("error.title"))
    } finally {
      inFlight.current = false
      setJoining(false)
    }
  }

  // Membership is what entitles the account to the event's pack, so leaving
  // withdraws that access on the launcher's next check — worth a real dialog.
  async function handleLeave() {
    setConfirmLeave(false)
    if (inFlight.current) return
    inFlight.current = true
    setJoining(true)
    try {
      const res = await EventsService.leaveEvent(id)
      if (res.success) {
        toast.success(t("detail.left"))
        refetchParts()
        refetchEvent()
      } else {
        toast.error(res.userMessage || t("error.title"))
      }
    } catch {
      toast.error(t("error.title"))
    } finally {
      inFlight.current = false
      setJoining(false)
    }
  }

  return (
    <main className="wrap pb-[5.625rem] pt-6">
      <Link
        href="/eventos"
        className="mb-5 inline-flex items-center gap-2 font-mono text-11/none font-semibold uppercase tracking-caps text-txt-dim no-underline transition-colors hover:text-txt"
      >
        <Icon name="back" size={14} /> {t("detail.back")}
      </Link>

      <EventBanner event={event} className="mb-6" />

      <EventTournaments eventId={id} modules={event.modules} />

      <div className="grid items-start gap-5 [grid-template-columns:1fr_21.25rem] max-[980px]:grid-cols-1">
        {/* main */}
        <div className="grid min-w-0 gap-5">
          <Panel title={t("detail.about")}>
            <p className="font-body text-15/[1.6] text-txt-muted text-pretty">{event.description || "—"}</p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
              <span className="inline-flex items-center gap-2 font-mono text-12/none uppercase tracking-display text-txt-muted" title={t("card.timezone")}>
                <Icon name="calendar" size={14} className="text-accent" />
                {formatEventDate(event.startDate) || "—"}
                {event.endDate ? ` — ${formatEventDate(event.endDate)}` : ""}
                {event.startDate ? ` • ${t("card.timezone")}` : ""}
              </span>
              <span className="inline-flex items-center gap-2 font-mono text-12/none uppercase tracking-display text-txt-muted">
                <Icon name="users" size={14} className="text-accent" />
                {t("detail.participantsCount", { count })}
              </span>
              {gameId && gameName && (
                <Link
                  href={`/juegos/${gameId}`}
                  className="inline-flex items-center gap-2 font-mono text-12/none uppercase tracking-display text-txt-muted no-underline transition-colors duration-[140ms] hover:text-accent-bright focus-ring"
                >
                  <Icon name="gamepad" size={14} className="text-accent" />
                  {gameName}
                  <Icon name="arrow" size={12} />
                </Link>
              )}
            </div>
          </Panel>

          <Panel title={t("detail.achievements")} aside={<span className="font-mono text-11 text-txt-dim">{ach.length}</span>}>
            {progress && ach.length > 0 && !achError && (
              <YourProgress
                earned={earnedCount}
                total={ach.length}
                points={earnedPoints}
                rank={viewerRank}
                ranked={fullBoard.length}
                formatNumber={formatNumber}
              />
            )}
            {achError ? (
              <ErrorState size="inline" title={t("detail.achError")} onRetry={() => refetchAch()} />
            ) : ach.length === 0 ? (
              <p className="font-body text-14 text-txt-dim">{t("detail.empty")}</p>
            ) : (
              <div className="grid gap-3">
                {ach.map((a) => (
                  <AchievementItem key={a.id} achievement={a} />
                ))}
              </div>
            )}
          </Panel>
        </div>

        {/* aside */}
        <div className="grid gap-5 max-[980px]:grid-cols-2 max-[560px]:grid-cols-1">
          <div className="border border-solid border-line border-t-[3px] border-t-accent bg-panel p-[1.375rem] text-center cut-corner cut-corner-edge">
            <div className="font-display text-54/[0.9] font-extrabold italic text-txt">{count}</div>
            <div className="mt-1.5 font-mono text-10/none uppercase tracking-caps-wide text-txt-muted">
              {t("detail.participants")}
            </div>
            <div className="mt-5">
              {!session?.user ? (
                <Button variant="pri" icon="user" href="/entrar" className="w-full">
                  {t("detail.loginToJoin")}
                </Button>
              ) : joined ? (
                <div className="grid gap-2 justify-items-center">
                  <Badge tone="ok">{t("detail.participating")}</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="logout"
                    loading={joining}
                    onClick={() => setConfirmLeave(true)}
                  >
                    {t("detail.leave")}
                  </Button>
                </div>
              ) : memberStatus === "removed" ? (
                // The API refuses both join and leave for a removed membership,
                // so a button here can only produce errors.
                <p className="font-body text-13 text-txt-dim">{t("detail.removedNotice")}</p>
              ) : (
                <Button variant="pri" icon="plus" loading={joining} onClick={handleJoin} className="w-full">
                  {t("detail.participate")}
                </Button>
              )}
            </div>
          </div>

          <Panel
            title={t("detail.leaderboard")}
            bodyClassName="p-0"
            aside={
              <Link href="/clasificacion" className="-my-1.5 inline-block py-1.5 font-mono text-11 font-semibold uppercase tracking-caps text-accent no-underline hover:text-accent-bright focus-ring">
                {t("detail.viewRanking")}
              </Link>
            }
          >
            {lbError ? (
              <ErrorState size="inline" title={t("detail.leaderError")} onRetry={() => refetchLb()} className="p-5" />
            ) : board.length === 0 ? (
              <p className="p-5 font-body text-13 text-txt-dim">{t("detail.leaderEmpty")}</p>
            ) : (
              <div className="grid">
                {[...board, ...(viewerBelowPreview && viewerBoardRow ? [viewerBoardRow] : [])].map((p, i) => (
                  <React.Fragment key={p.participantId ?? `row-${i}`}>
                    {viewerBelowPreview && p === viewerBoardRow && (
                      <div aria-hidden className="border-b border-dashed border-line-2 py-0.5 text-center font-mono text-10/none text-txt-dim">
                        ⋯
                      </div>
                    )}
                    <RankedRow
                      variant="compact"
                      rank={boardRanks.get(p) ?? i + 1}
                      name={p.nickname}
                      handle={p.handle}
                      avatarUrl={p.avatar}
                      isYou={isViewer(p)}
                      youLabel={tLb("you")}
                      metrics={[{ key: "points", value: formatNumber(Number(p.totalPoints) || 0), label: t("detail.points"), active: true }]}
                    />
                  </React.Fragment>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Randomlocke transparency. `modules` already answers whether this event
          has a randomizer, so the section is no longer mounted on every event
          just to fetch a config that is usually absent. Drafts read as null
          server-side, so they stay invisible here. */}
      {event.modules?.randomizer && <RandomlockeSection eventId={id} />}

      <ConfirmDialog
        open={confirmLeave}
        title={t("detail.leaveTitle")}
        body={t("detail.leaveConfirm")}
        confirmLabel={t("detail.leave")}
        busy={joining}
        onConfirm={handleLeave}
        onClose={() => setConfirmLeave(false)}
      />
    </main>
  )
}

/**
 * The tournaments composed into this event (`tournaments.event_id`), high on
 * the page: for most events the tournament IS how you take part, so it sits
 * right under the hero, not after the board.
 *
 * Asks the list for `eventId`; an API build without that filter answers with
 * every tournament, so the result is also checked here — by `eventId` when the
 * summary carries it, else by the one tournament `modules` names.
 */
function EventTournaments({ eventId, modules }: { eventId: number; modules?: EventModules }) {
  const t = useTranslations("events.detail")
  const linked = modules?.tournament
  const { tournaments, isLoading, error, refetch } = useTournaments({ eventId })
  const list = React.useMemo(() => {
    const own = tournaments.filter((tn) =>
      tn.eventId !== undefined ? tn.eventId === eventId : linked ? tn.slug === linked.slug : false,
    )
    return sortTournaments(own)
  }, [tournaments, eventId, linked])

  if (isLoading || (!error && list.length === 0)) return null
  return (
    <section aria-labelledby="ev-tournaments" className="mb-6">
      <div className="mb-3 flex items-baseline gap-2.5">
        <h2 id="ev-tournaments" className="font-display text-22/none font-extrabold uppercase italic tracking-text text-txt">
          {t("tournamentsTitle")}
        </h2>
        {list.length > 0 && <span className="font-mono text-11 text-txt-dim">{list.length}</span>}
      </div>
      {error ? (
        <ErrorState size="inline" title={t("tournamentsError")} onRetry={() => refetch()} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((tn) => (
            <TnSummaryCard key={tn.id} tn={tn} />
          ))}
        </div>
      )}
    </section>
  )
}

/**
 * The signed-in participant's own line on the achievements panel: what they
 * have, what it is worth, and where that puts them on this event's board.
 */
function YourProgress({
  earned,
  total,
  points,
  rank,
  ranked,
  formatNumber,
}: {
  earned: number
  total: number
  points: number
  rank: number | null
  ranked: number
  formatNumber: (n: number) => string
}) {
  const t = useTranslations("events.detail")
  const pct = total > 0 ? Math.round((earned / total) * 100) : 0
  return (
    <div className="mb-4 grid gap-3 border border-solid border-accent-line border-l-4 border-l-accent bg-[linear-gradient(100deg,var(--accent-soft),var(--panel)_70%)] px-4 py-3.5 cut-tag cut-tag-edge [--cut-line:var(--accent-line)] [--cut-tag:10px]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="grid gap-1.5">
          <span className="font-mono text-10/none font-semibold uppercase tracking-caps-wide text-accent-bright">{t("yourProgress")}</span>
          <span className="font-display text-28/none font-extrabold italic text-txt">
            {formatNumber(earned)}
            <em className="not-italic text-txt-dim">/{formatNumber(total)}</em>
            <span className="ml-2 font-mono text-11 font-medium not-italic text-txt-muted">{t("yourProgressEarned")}</span>
          </span>
        </div>
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2">
          <div className="grid gap-1 text-right">
            <dt className="font-mono text-9/none uppercase tracking-caps-wide text-txt-dim">{t("yourPoints")}</dt>
            <dd className="m-0 font-mono text-15/none font-semibold text-accent">{formatNumber(points)}</dd>
          </div>
          {rank != null && (
            <div className="grid gap-1 text-right">
              <dt className="font-mono text-9/none uppercase tracking-caps-wide text-txt-dim">{t("yourRank")}</dt>
              <dd className="m-0 font-mono text-15/none font-semibold text-txt">
                #{formatNumber(rank)}
                <span className="ml-1 text-11 font-medium text-txt-dim">{t("ofRanked", { total: formatNumber(ranked) })}</span>
              </dd>
            </div>
          )}
        </dl>
      </div>
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={earned}
        aria-label={t("yourProgress")}
        className="block h-1.5 overflow-hidden border border-solid border-line bg-base"
      >
        <i className="block h-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
    </div>
  )
}
