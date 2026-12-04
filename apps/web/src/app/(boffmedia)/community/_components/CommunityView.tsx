"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, ErrorState, Icon, Panel, Spinner, ToolHeader, type IconName } from "@boffmedia/ui"
import { EventCard, eventStatus, type EventLike } from "@/components/boffmedia/ui/events"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { useGetLeaderboards } from "@/hooks/events/useGetLeaderboards"
import { useFormat } from "@boffmedia/ui/useFormat"
import { DISCORD } from "@/components/boffmedia/ui/landing/landing-data"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"
import { PlayerChip, RankedRow, standings } from "@/components/boffmedia/ui/community"
import { useSiteActivity } from "@/hooks/community/useCommunity"
import { useBoffSession } from "@/services/useBoffSession"

type DoorKey = "events" | "tournaments" | "forum" | "ranking" | "achievements" | "calendar"

const LINKS: { href: string; icon: IconName; key: DoorKey }[] = [
  { href: "/eventos", icon: "trophy", key: "events" },
  { href: "/torneos", icon: "sword", key: "tournaments" },
  { href: "/foro", icon: "message", key: "forum" },
  { href: "/clasificacion", icon: "chart", key: "ranking" },
  { href: "/logros", icon: "star", key: "achievements" },
  { href: "/calendario", icon: "calendar", key: "calendar" },
]

interface TopEntry {
  participantId?: number
  userId?: number
  nickname: string
  handle?: string | null
  avatar?: string | null
  totalPoints: number
}

export function CommunityView() {
  const t = useTranslations("community")
  const tCal = useTranslations("calendario")
  const tLb = useTranslations("leaderboard")
  const { number: formatNumber, timeAgo } = useFormat()
  const { events, error: eventsError, isLoading: eventsLoading, refetch: refetchEvents } = useGetEvents()
  const { leaderboards, error: lbError, isLoading: lbLoading, refetch: refetchLb } = useGetLeaderboards()
  const { activity } = useSiteActivity(6)
  const { session } = useBoffSession()
  const viewerId = session?.user?.id ? Number(session.user.id) : null

  const upcoming = React.useMemo(() => {
    const list = (Array.isArray(events) ? events : []) as EventLike[]
    return list
      .filter((e) => eventStatus(e) !== "completed")
      // Undated events sort last — Infinity, not the epoch `new Date(null)` gives.
      .sort(
        (a, b) =>
          (a.startDate ? new Date(a.startDate).getTime() : Infinity) -
          (b.startDate ? new Date(b.startDate).getTime() : Infinity)
      )
      .slice(0, 4)
  }, [events])

  const { top, ranks } = React.useMemo(() => {
    const list = (Array.isArray(leaderboards) ? leaderboards : []) as TopEntry[]
    const points = (e: TopEntry) => Number(e.totalPoints) || 0
    const ranks = standings(list, points)
    const top = [...list].sort((a, b) => (ranks.get(a) ?? 0) - (ranks.get(b) ?? 0)).slice(0, 5)
    return { top, ranks }
  }, [leaderboards])

  return (
    <PageFrame>
      <ToolHeader className="mb-6" title={t("title")} sub={t("lead")} />

      {/* Discord CTA */}
      <div className="mb-8 flex flex-wrap items-center gap-5 border border-solid border-accent-line border-l-4 border-l-accent bg-[linear-gradient(120deg,var(--accent-soft),var(--panel)_60%)] px-7 py-6 max-[560px]:px-5 cut-corner cut-corner-edge [--cut-line:var(--accent-line)]">
        <span className="grid h-[3.375rem] w-[3.375rem] flex-none place-items-center bg-accent text-accent-ink [clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]">
          <Icon name="discord" size={26} />
        </span>
        <div className="min-w-0 flex-1 basis-[14rem]">
          <h2 className="text-22 not-italic normal-case text-txt">{t("discord.title")}</h2>
          <p className="mt-1.5 font-body text-15 text-txt-muted">{t("discord.lead")}</p>
        </div>
        <Button variant="pri" icon="discord" href={DISCORD} className="flex-none max-[560px]:w-full">
          {t("discord.cta")}
        </Button>
      </div>

      {/* quick links */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 min-[1100px]:grid-cols-6">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="group flex items-center gap-3 border border-solid border-line bg-panel px-4 py-3.5 no-underline cut-tag cut-tag-edge hover:[--cut-line:var(--accent-line)] [--cut-line:var(--line)] transition-[border-color,background] duration-[140ms] hover:border-accent-line hover:bg-panel-2 focus-edge"
          >
            <Icon name={l.icon} size={18} className="flex-none text-accent" />
            <span className="min-w-0 truncate font-display text-14 font-bold uppercase tracking-text text-txt">
              {t(`links.${l.key}`)}
            </span>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-5 [grid-template-columns:1.4fr_1fr] max-[900px]:grid-cols-1">
        {/* upcoming events */}
        <Panel
          title={t("events.title")}
          aside={
            <Link href="/eventos" className="-my-1.5 inline-block py-1.5 font-mono text-11 font-semibold uppercase tracking-caps text-accent no-underline hover:text-accent-bright focus-ring">
              {t("events.viewAll")}
            </Link>
          }
          bodyClassName="grid gap-3"
        >
          {eventsLoading ? (
            <div className="grid min-h-[8rem] place-items-center">
              <Spinner />
            </div>
          ) : eventsError ? (
            <ErrorState size="panel" title={t("errors.events")} onRetry={() => refetchEvents()} />
          ) : upcoming.length === 0 ? (
            <p className="font-body text-14 text-txt-dim">{t("events.none")}</p>
          ) : (
            upcoming.map((e) => <EventCard key={e.id} event={e} />)
          )}
        </Panel>

        <div className="grid min-w-0 gap-5">
          {/* top players */}
          <Panel
            title={t("players.title")}
            aside={
              <Link href="/clasificacion" className="-my-1.5 inline-block py-1.5 font-mono text-11 font-semibold uppercase tracking-caps text-accent no-underline hover:text-accent-bright focus-ring">
                {t("players.viewAll")}
              </Link>
            }
            bodyClassName="p-0"
          >
            {lbLoading ? (
              <div className="grid min-h-[8rem] place-items-center">
                <Spinner />
              </div>
            ) : lbError ? (
              <ErrorState size="panel" title={t("errors.players")} onRetry={() => refetchLb()} />
            ) : top.length === 0 ? (
              <p className="p-5 font-body text-14 text-txt-dim">{t("players.none")}</p>
            ) : (
              <div className="grid">
                {top.map((p, i) => (
                  <RankedRow
                    key={p.participantId ?? p.userId ?? i}
                    variant="compact"
                    rank={ranks.get(p) ?? i + 1}
                    name={p.nickname}
                    handle={p.handle}
                    avatarUrl={p.avatar}
                    isYou={viewerId != null && Number(p.userId) === viewerId}
                    youLabel={tLb("you")}
                    metrics={[{ key: "points", value: formatNumber(Number(p.totalPoints) || 0), label: tLb("sort.points"), active: true }]}
                  />
                ))}
              </div>
            )}
          </Panel>

          {/* recent activity — real rows only; the panel is absent when there are none */}
          {activity.length > 0 && (
            <Panel title={t("activity.title")} bodyClassName="p-0">
              <ul className="m-0 grid list-none p-0">
                {activity.map((a, i) => (
                  <li
                    key={`${a.type}-${a.at}-${i}`}
                    className={cn(
                      "grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] items-center gap-3 border-b border-solid border-line border-l-2 px-4 py-2.5 last:border-b-0 max-[420px]:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)]",
                      a.type === "achievement" ? "border-l-ok" : "border-l-signal",
                    )}
                  >
                    <PlayerChip
                      size="sm"
                      name={a.actor}
                      handle={a.handle}
                      sub={timeAgo(a.at)}
                      className="w-full"
                    />
                    <span className="min-w-0 font-body text-13/[1.35] text-txt-muted">
                      {t.rich(a.type === "achievement" ? "activity.achievement" : "activity.join", {
                        name: a.name,
                        b: (chunks) => <b className="font-semibold text-txt">{chunks}</b>,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </PageFrame>
  )
}
