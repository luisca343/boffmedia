"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Countdown, Icon } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage"
import { PlayerChip } from "@/components/boffmedia/ui/community/PlayerChip"
import { evHue } from "@/components/boffmedia/ui/events"
import { TnFormatBadge, TnStatusChip } from "@/components/boffmedia/ui/tournaments"
import type { TournamentDetailApi } from "@/services/api/boffmedia/tournamentsService"

/**
 * The tournament page header, at the same weight as an event's (EventBanner):
 * art or trophy glyph behind, a flags row, the display title, «Parte de …»,
 * the champion when there is one, the description and the entry actions.
 */
export function TorneoHero({ tn, children }: { tn: TournamentDetailApi; children?: React.ReactNode }) {
  const t = useTranslations("torneos")
  const hue = evHue(tn.hue)
  const startsAhead = tn.startDate != null && Date.parse(tn.startDate) > Date.now()

  return (
    <div
      style={{ "--ghue": hue } as React.CSSProperties}
      className="relative mb-5 flex min-h-[22rem] flex-col justify-end overflow-hidden border-b-[3px] border-[color-mix(in_srgb,var(--ghue)_75%,transparent)] bg-base-2"
    >
      <div className="absolute inset-0 z-0">
        <ArtImage
          src={tn.banner || tn.icon}
          alt=""
          fallback={<div className="absolute inset-0 bg-panel-2" />}
        />
      </div>
      <div className="pointer-events-none absolute inset-0 z-[1] [background:linear-gradient(to_top,var(--bg)_2%,color-mix(in_srgb,var(--bg)_60%,transparent)_42%,transparent_82%),linear-gradient(100deg,color-mix(in_srgb,var(--bg)_82%,transparent)_6%,color-mix(in_srgb,var(--bg)_20%,transparent)_48%,transparent_70%),radial-gradient(120%_120%_at_90%_6%,color-mix(in_srgb,var(--ghue)_18%,transparent),transparent_52%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] opacity-40 mix-blend-multiply [background:repeating-linear-gradient(to_bottom,transparent_0_3px,rgba(0,0,0,0.2)_3px_4px)]" />
      <Icon name="trophy" size={300} className="pointer-events-none absolute right-[-1.875rem] top-[-1.25rem] z-[1] text-[var(--ghue)] opacity-[0.13] max-[560px]:size-[180px]" />

      <div className="relative z-[2] max-w-[62.5rem] px-[clamp(1.125rem,3.2vw,2.5rem)] pb-[1.625rem] pt-10">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <TnStatusChip status={tn.status} registrationOpen={tn.registrationOpen} lg />
          {tn.status === "registration" && startsAhead && <Countdown date={tn.startDate!} />}
          <TnFormatBadge format={tn.format} />
          {tn.gameTitle && (
            <GameFlag gameId={tn.gameId} title={tn.gameTitle} />
          )}
        </div>

        <h1 className="text-[clamp(2.375rem,5.4vw,4.5rem)]/[0.92] [overflow-wrap:anywhere]">{tn.name}</h1>

        {tn.event && (
          <Link
            href={`/eventos/${tn.event.id}`}
            className="group/ev mt-3 inline-flex w-fit max-w-full items-center gap-2 border-l-2 border-solid border-accent pl-3 font-mono text-12 uppercase tracking-caps text-txt-muted no-underline transition-colors duration-[140ms] hover:text-txt focus-ring"
          >
            <Icon name="calendar" size={13} className="flex-none text-accent" />
            <span className="min-w-0 truncate">
              {t.rich("detail.partOf", {
                event: tn.event.title,
                b: (chunks) => <b className="font-semibold text-txt group-hover/ev:text-accent-bright">{chunks}</b>,
              })}
            </span>
            <Icon name="arrow" size={12} className="flex-none" />
          </Link>
        )}

        {tn.champion && (
          <div className="mt-4 flex w-fit max-w-full items-center gap-3 border border-solid border-accent-line bg-[linear-gradient(90deg,var(--accent-soft),var(--panel)_70%)] py-2 pl-3 pr-4 cut-corner cut-corner-edge [--cut-line:var(--accent-line)]">
            <Icon name="trophy" size={20} className="flex-none text-accent-bright" />
            {tn.champion.kind === "team" ? (
              <span className="grid min-w-0">
                <b className="truncate font-display text-15 font-bold uppercase">{tn.champion.name}</b>
                <span className="font-mono text-10 uppercase tracking-caps text-txt-muted">{t("detail.champion")}</span>
              </span>
            ) : (
              <PlayerChip
                name={tn.champion.name}
                handle={tn.champion.handle}
                avatarUrl={tn.champion.avatar}
                sub={t("detail.champion")}
                podium
              />
            )}
          </div>
        )}

        {tn.description && (
          <p className="mt-3.5 max-w-[66ch] whitespace-pre-line font-body text-16/[1.6] text-txt-muted text-pretty">
            {tn.description}
          </p>
        )}

        {children && <div className="mt-[1.375rem] flex flex-wrap items-center gap-2.5">{children}</div>}
      </div>
    </div>
  )
}

function GameFlag({ gameId, title }: { gameId: number | null; title: string }) {
  const body = (
    <>
      <span className="grid h-[1.625rem] w-[1.625rem] flex-none place-items-center border-[1.5px] border-solid border-[color-mix(in_srgb,var(--ghue)_55%,var(--line-2))] bg-[color-mix(in_srgb,var(--ghue)_14%,var(--bg))] text-[var(--ghue)] cut-seal cut-seal-edge [--cut-w:1.5px] [--cut-line:color-mix(in_srgb,var(--ghue)_55%,var(--line-2))] [--cut:5px]">
        <Icon name="gamepad" size={13} />
      </span>
      {title}
    </>
  )
  const cls = "inline-flex items-center gap-2 font-mono text-11/none font-semibold uppercase tracking-caps text-txt-muted"
  return gameId ? (
    <Link href={`/juegos/${gameId}`} className={`${cls} no-underline transition-colors duration-[140ms] hover:text-accent-bright focus-ring`}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  )
}

/**
 * The tournament's terms at a glance. Every fact is optional — a cell appears
 * only when the payload has the value, so a sparse tournament shows fewer
 * cells instead of dashes.
 */
export function TorneoFacts({ tn }: { tn: TournamentDetailApi }) {
  const t = useTranslations("torneos")
  const { date, dateTime } = useFormat()
  const d = (iso: string | null) => (iso ? date(iso, { day: "numeric", month: "short", year: "numeric" }) : null)
  const start = d(tn.startDate)
  const end = d(tn.endDate)
  const count = tn.participants.length

  const facts: { key: string; icon: Parameters<typeof Icon>[0]["name"]; label: string; value: React.ReactNode; hot?: boolean }[] = []
  facts.push({ key: "format", icon: "trophy", label: t("facts.format"), value: t(`format.${tn.format}`) })
  if (tn.format !== "leaderboard" && tn.bestOf > 0) {
    facts.push({ key: "bestOf", icon: "target", label: t("facts.bestOf"), value: t("facts.bestOfValue", { n: tn.bestOf }) })
  }
  facts.push({
    key: "players",
    icon: "users",
    label: tn.competitorKind === "team" ? t("facts.teams") : t("facts.players"),
    value: tn.maxParticipants ? (
      <>
        {count}
        <em className="not-italic text-txt-dim">/{tn.maxParticipants}</em>
      </>
    ) : (
      count
    ),
  })
  if (tn.gameTitle) facts.push({ key: "game", icon: "gamepad", label: t("facts.game"), value: tn.gameTitle })
  if (start || end) {
    facts.push({
      key: "dates",
      icon: "calendar",
      label: t("facts.dates"),
      value: start && end && start !== end ? `${start} — ${end}` : (start ?? end),
    })
  }
  if (tn.entryDeadline && (tn.status === "registration" || tn.status === "draft")) {
    facts.push({
      key: "deadline",
      icon: "clock",
      label: t("facts.deadline"),
      value: dateTime(tn.entryDeadline, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
      hot: true,
    })
  }

  return (
    <dl className="mb-6 grid gap-px border border-solid border-line bg-line [grid-template-columns:repeat(auto-fit,minmax(9rem,1fr))]">
      {facts.map((f) => (
        <div key={f.key} className={`grid content-start gap-2 px-4 py-3.5 ${f.hot ? "bg-accent-soft shadow-[inset_0_3px_0_var(--accent)]" : "bg-panel"}`}>
          <dt className="inline-flex items-center gap-1.5 font-mono text-10/none font-medium uppercase tracking-caps-wide text-txt-muted">
            <Icon name={f.icon} size={13} className="flex-none text-accent" />
            {f.label}
          </dt>
          <dd className="m-0 font-display text-20/[1.1] font-extrabold italic text-txt [overflow-wrap:anywhere]">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}
