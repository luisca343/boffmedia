"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Icon, Toggle } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { AvAttention, AvProgressBar, type AvAttentionItem } from "../../_components/ui/av-kit"
import type { TnMatchApi, TnPhaseApi, TournamentDetailApi } from "@/services/api/boffmedia/tournamentsService"
import {
  attentionItems,
  fieldStats,
  isPreStart,
  livePhase,
  matchStats,
  openIncidents,
  pendingVerifications,
  registrationIsOpen,
  type AttentionItem,
} from "./lifecycle"
import type { ManageTab } from "./Manage"
import { AttentionText, Group, Row, useRoundLabel, useAdvanceText, useMatchAttention, useTournamentDate } from "./parts"

export interface OverviewActions {
  toggleRegistration: () => void
  toggleCheckIn: () => void
  resolveField: () => void
  openGenerate: () => void
  publish: () => void
  goTab: (tab: ManageTab) => void
}

/** Above this many, the matches waiting on staff are counted instead of listed. */
const MAX_LISTED = 4

/** Where we are, what needs a human, and the windows an organiser flips. */
export function OverviewTab({
  tn,
  matches,
  actions,
  sync,
}: {
  sync: { at: Date | null; failed: boolean; retry: () => void }
  tn: TournamentDetailApi
  matches: TnMatchApi[]
  actions: OverviewActions
}) {
  const t = useTranslations("tournaments")
  const ta = useTranslations("tournaments.attention")
  const advanceText = useAdvanceText()
  const date = useTournamentDate()
  const matchAttention = useMatchAttention(tn.slug, matches)
  const fs = fieldStats(tn)
  const ms = matchStats(matches)
  const verifying = pendingVerifications(matches)
  const label = useRoundLabel(matches)
  const [shown, show] = useState(8)
  const pre = isPreStart(tn)
  const lp = livePhase(tn)
  const regOpen = registrationIsOpen(tn)
  const fieldOpen = tn.teamsheetLockedAt == null

  // ── what needs a human ─────────────────────────────────────────────────────
  // Domain items → kit items: wording and the click that starts the fix.
  const cta = (item: AttentionItem): { label: string; onClick: () => void } | undefined => {
    switch (item.id) {
      case "regInconsistent": return { label: ta("go.openReg"), onClick: actions.toggleRegistration }
      case "draftBracketUnpublished": return { label: ta("go.publish"), onClick: actions.publish }
      case "disputed":
      case "judgeCalls": return { label: ta("go.matches"), onClick: () => actions.goTab("matches") }
      case "missingSteps":
      case "droppedReadmittable": return { label: ta("go.participants"), onClick: () => actions.goTab("participants") }
      case "deadlinePassedUnresolved": return { label: ta("go.resolve"), onClick: actions.resolveField }
      case "startSoonCheckInClosed": return { label: ta("go.openCheckIn"), onClick: actions.toggleCheckIn }
      default: return undefined
    }
  }
  const hint = (item: AttentionItem) =>
    item.id === "missingSteps"
      ? [
          fs.missingCheckIn > 0 && t("missingCheckInN", { count: fs.missingCheckIn }),
          fs.missingTeamsheet > 0 && t("missingTeamN", { count: fs.missingTeamsheet }),
          ta("hint.missingSteps"),
        ].filter(Boolean).join(" · ")
      : ta(`hint.${item.id}`)
  const items: AvAttentionItem[] = attentionItems(tn, matches).flatMap((it): AvAttentionItem[] => {
    if ((it.id === "disputed" || it.id === "judgeCalls") && (it.count ?? 0) <= MAX_LISTED) {
      return openIncidents(matches)
        .filter((m) => (it.id === "disputed" ? m.proposalState === "disputed" : m.judgeRequestedAt && m.proposalState !== "disputed"))
        .map(matchAttention)
    }
    const go = cta(it)
    return [{
      id: it.id,
      tone: it.tone,
      text: (
        <AttentionText
          title={ta(it.id, { count: it.count ?? 0, hours: it.hours ?? 0 })}
          sub={hint(it)}
          action={go && <Button size="sm" onClick={go.onClick}>{go.label}</Button>}
        />
      ),
    }]
  })

  // ── progress of the matches being played ───────────────────────────────────
  const round = lp?.format === "swiss" ? lp.view.rounds?.[lp.view.rounds.length - 1] : undefined
  const inRound = round ? matchStats(round) : ms

  // ── facts ──────────────────────────────────────────────────────────────────
  const cut = (lp ?? tn.phases?.[0])?.advance ? (lp ?? tn.phases[0]) : null
  const facts: [string, string | null][] = [
    [t("factGame"), tn.gameTitle],
    [t("format"), tn.phases?.length > 1
      ? tn.phases.map(p => t(`formatLabel.${p.format}`)).join(" → ")
      : t(`formatLabel.${tn.format}`)],
    [t("factMatches"), t("bestOfN", { n: lp?.bestOf ?? tn.bestOf })],
    [t("factCut"), cut?.advance ? advanceText(cut.advance, cut.format === "groups") : null],
    [t("entryDeadline"), date(tn.entryDeadline, { time: true })],
    [t("endDate"), date(tn.endDate, { time: true })],
    [t("factEvent"), tn.event?.title ?? null],
  ]

  return (
    <div className="grid gap-8 pt-2">
      <Stages tn={tn} />
      {(tn.status === "live" || tn.status === "registration") && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-14">
          <span role="status" className={sync.failed ? "font-bold" : "text-txt-muted"}>
            {sync.failed ? t("deskStale") : sync.at ? t("deskSync", { time: sync.at.toLocaleTimeString() }) : t("deskLoading")}
          </span>
          <Button size="sm" onClick={sync.retry}>{t("deskRefresh")}</Button>
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 content-start gap-8">
          <Group title={ta("title")}>
            <AvAttention items={items} empty={ta("clear")} className="[&>li]:border-solid" />
          </Group>
          {tn.status === "live" && sync.at && (
            <Group title={t("deskWaiting", { count: verifying.length })}>
              {verifying.slice(0, shown).map(m => (
                <Row key={m.id} title={t("roundTable", { round: label(m), table: m.position + 1 })}
                  sub={[m.top?.name,m.bot?.name].join(" · ")}>
                  <Button size="sm" href={`/torneos/${tn.slug}/partida/${m.id}`} target="_blank" rel="noreferrer">
                    {t("deskView")}
                  </Button>
                </Row>
              ))}
              {verifying.length > shown && (
                <Button size="sm" onClick={() => show(shown + 20)}>
                  {t("showMoreN", { count: Math.min(20, verifying.length - shown) })}
                </Button>
              )}
            </Group>
          )}
          {inRound.total > 0 && (
            <Group title={round ? t("roundLabel.swiss", { n: round[0]?.roundNumber ?? lp?.view.rounds?.length ?? 1 }) : t("matches")}>
              <div className="flex items-center gap-4 pt-3.5">
                <AvProgressBar value={inRound.done} max={inRound.total} className="flex-1" />
                <span className="font-body text-14 text-txt-muted">
                  {t.rich("matchesDone", {
                    done: inRound.done,
                    total: inRound.total,
                    b: (chunks) => <b className="font-semibold text-txt">{chunks}</b>,
                  })}
                </span>
              </div>
            </Group>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-8">
          <Group title={t("windows.title")} hint={t("windows.hint")}>
            {pre && (
              <Row title={t("registration")} sub={regOpen ? t("regOpen") : t("regClosed")}>
                <Toggle checked={regOpen} onChange={actions.toggleRegistration} aria-label={t("registration")} />
              </Row>
            )}
            <Row title={t("checkIn")} sub={tn.checkInOpen ? t("checkInOpen") : t("checkInClosed")}>
              <Toggle checked={tn.checkInOpen} onChange={actions.toggleCheckIn} aria-label={t("checkIn")} />
            </Row>
            {pre && (
              <Row
                title={t("fieldLabel")}
                sub={
                  fieldOpen
                    ? `${t("enteredN", { entered: fs.entered, active: fs.active })} ${t("windows.fieldHint")}`
                    : t("fieldClosed")
                }
              >
                {/* Resolving twice would re-drop anyone re-admitted in between. */}
                {fieldOpen && <Button size="sm" onClick={actions.resolveField}>{t("resolveField")}</Button>}
              </Row>
            )}
          </Group>

          <Group title={t("factsTitle")}>
            <dl>
              {facts.filter(([, value]) => value).map(([label, value]) => (
                <div key={label} className="flex gap-4 border-b border-solid border-line py-2.5 font-body text-14 leading-snug last:border-b-0">
                  <dt className="w-28 shrink-0 text-txt-muted">{label}</dt>
                  <dd className="m-0 min-w-0 text-txt">{value}</dd>
                </div>
              ))}
            </dl>
          </Group>
        </div>
      </div>
    </div>
  )
}

type StageState = "done" | "active" | "idle"

const STAGE_BAR: Record<StageState, string> = { done: "bg-ok", active: "bg-accent", idle: "bg-line-2" }

/** The whole run in one line: getting in, then every phase to be played. */
function Stages({ tn }: { tn: TournamentDetailApi }) {
  const t = useTranslations("tournaments")
  const fs = fieldStats(tn)
  const pre = isPreStart(tn)
  const regOpen = registrationIsOpen(tn)
  const phases = tn.phases ?? []

  const phaseState = (p: TnPhaseApi): StageState => {
    if (tn.status === "completed" || p.status === "completed") return "done"
    // A bracket generated as a draft is live for the API and unseen by players.
    return p.status === "live" && tn.status === "live" ? "active" : "idle"
  }
  const phaseSub = (p: TnPhaseApi, state: StageState) => {
    if (state === "done") return p.qualifiedCount != null ? t("qualifiedN", { count: p.qualifiedCount }) : t("phaseStatus.completed")
    if (pre && p.status === "live") return t("unpublished")
    if (p.format === "swiss" && p.rounds) {
      const played = p.view.rounds?.length ?? 0
      return state === "active" && played > 0
        ? t("roundOf", { n: played, total: p.rounds })
        : t("roundsN", { count: p.rounds })
    }
    return p.format === "leaderboard" ? t(`formatLabel.${p.format}`) : t("bestOfN", { n: p.finalsBestOf ?? p.bestOf })
  }

  const stages: { key: string; name: string; state: StageState; sub: string }[] = [
    {
      key: "registration",
      name: t("registration"),
      state: tn.status === "draft" ? "idle" : regOpen ? "active" : "done",
      sub: tn.maxParticipants
        ? t("seatsN", { count: fs.registered, max: tn.maxParticipants })
        : t("entrantsN", { count: fs.registered }),
    },
    {
      key: "check-in",
      name: t("checkIn"),
      state: pre ? (tn.checkInOpen ? "active" : "idle") : "done",
      sub: t("checkedInN", { count: fs.checkedIn }),
    },
    ...phases.map((p) => {
      const state = phaseState(p)
      return {
        key: `phase-${p.order}`,
        name: phases.length === 1 ? t(`formatLabel.${p.format}`) : p.name,
        state,
        sub: phaseSub(p, state),
      }
    }),
  ]

  return (
    <ol className="m-0 grid list-none gap-x-1 gap-y-5 p-0 [grid-template-columns:repeat(auto-fit,minmax(8rem,1fr))]">
      {stages.map((s) => {
        // A cancelled run keeps its shape and loses its colour.
        const state = tn.status === "cancelled" ? "idle" : s.state
        return (
          <li key={s.key} aria-current={state === "active" ? "step" : undefined} className="min-w-0">
            <span aria-hidden className={cn("block h-[3px]", STAGE_BAR[state])} />
            <span className="mt-2.5 flex items-center gap-2 pr-3">
              {state !== "idle" && (
                <Icon name={state === "done" ? "check" : "play"} size={14} aria-hidden className={cn("shrink-0", state === "done" ? "text-ok" : "text-accent")} />
              )}
              <span className={cn("truncate font-body text-14 font-semibold", state === "idle" ? "text-txt-muted" : "text-txt")}>{s.name}</span>
            </span>
            <span className="mt-0.5 block pr-3 font-body text-13 leading-snug text-txt-muted">{s.sub}</span>
          </li>
        )
      })}
    </ol>
  )
}
