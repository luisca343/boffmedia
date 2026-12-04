"use client"

import Link from "next/link"
import { use, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Badge, Button, Empty, ErrorState, Field, Input, Modal, Panel, toast, Icon, Spinner } from "@boffmedia/ui"
import { PlayerChip } from "@/components/boffmedia/ui/community/PlayerChip"
import { TnEntrant, TnPodium } from "@/components/boffmedia/ui/tournaments"
import { useTournament } from "@/hooks/tournaments/useTournament"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useBoffSession } from "@/services/useBoffSession"
import {
  TournamentsService,
  type TournamentDetailApi,
} from "@/services/api/boffmedia/tournamentsService"
import { TorneoView } from "../../_components/TorneoView"
import { RegisterButton } from "../../_components/RegisterButton"
import { TeamsheetButton, TeamsheetViewButton } from "../../_components/TeamsheetEditor"
import * as A from "../../_lib/adapt"
import { TorneoFacts, TorneoHero } from "./TorneoHero"

/** Formats whose phase view is a bracket; the rest read as a table. */
const BRACKET_FORMATS = new Set(["single", "double", "groups"])

export function TorneoDetailView({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const t = useTranslations("torneos")
  const { slug } = use(params)
  const { tournament: tn, isLoading, error, notFound, refetch } = useTournament(slug)

  if (isLoading) {
    return (
      <div className="wrap grid place-items-center py-24">
        <Spinner />
      </div>
    )
  }
  if (!tn) {
    // A failed fetch is not a missing tournament: only a 404 says «not found».
    return (
      <main className="wrap py-16">
        {error && !notFound ? (
          <ErrorState title={t("detail.loadError")} onRetry={() => refetch()}>
            <Button variant="ghost" icon="back" href="/torneos">
              {t("detail.backToList")}
            </Button>
          </ErrorState>
        ) : (
          <Empty icon="trophy" title={t("detail.notFound")} lead={t("detail.notFoundLead")}>
            <Button variant="pri" icon="back" href="/torneos">
              {t("detail.backToList")}
            </Button>
          </Empty>
        )}
      </main>
    )
  }

  const preStart = tn.status === "registration" || tn.status === "draft"
  // Multi-phase tournaments may mix formats; the active one names the section.
  const activeFormat =
    tn.phases?.find((p) => p.id === tn.activePhaseId)?.format ?? tn.phases?.[0]?.format ?? tn.format
  const viewTitle = BRACKET_FORMATS.has(activeFormat) ? t("detail.bracketTitle") : t("detail.standingsTitle")

  return (
    <main className="wrap pb-[5.625rem] pt-6">
      <Link
        href="/torneos"
        className="mb-5 inline-flex items-center gap-2 font-mono text-11/none font-semibold uppercase tracking-caps text-txt-dim no-underline transition-colors hover:text-txt focus-ring"
      >
        <Icon name="back" size={14} /> {t("detail.backToList")}
      </Link>

      <TorneoHero tn={tn}>
        <RegisterButton detail={tn} onChange={refetch} />
        <CheckInButton detail={tn} onChange={refetch} />
        <SubmitScoreButton detail={tn} onChange={refetch} />
      </TorneoHero>

      <TorneoFacts tn={tn} />

      <EventGate detail={tn} />
      <EntryChecklist detail={tn} onChange={refetch} />
      <MyMatchBanner detail={tn} />

      {tn.status === "completed" && tn.podium.length > 0 && (
        <div className="mb-8">
          <TnPodium podium={tn.podium.map((p) => A.comp(p)!)} />
        </div>
      )}

      {!preStart && (
        <section aria-labelledby="tn-view-title" className="mb-8 grid gap-3">
          <SectionTitle id="tn-view-title">{viewTitle}</SectionTitle>
          <TorneoView detail={tn} />
        </section>
      )}

      {(tn.rules || tn.prizes) && (
        <div className="mb-6 grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]">
          {tn.rules && <TextPanel title={t("detail.rulesTitle")} icon="list" body={tn.rules} />}
          {tn.prizes && <TextPanel title={t("detail.prizesTitle")} icon="trophy" body={tn.prizes} accent />}
        </div>
      )}

      <OpenTeamsheets detail={tn} />

      <ParticipantsPanel detail={tn} />
    </main>
  )
}

function SectionTitle({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="flex items-center gap-3 font-mono text-11/none font-semibold uppercase not-italic tracking-caps-wide text-txt-muted"
    >
      <span aria-hidden className="h-3.5 w-[3px] bg-accent" />
      {children}
      <span aria-hidden className="h-px flex-1 bg-line" />
    </h2>
  )
}

/**
 * A tournament composed into an event draws its field from that event, so a
 * non-member's register button will be refused. Say so where they can act on
 * it, with the link, instead of after a failed request.
 */
function EventGate({ detail }: { detail: TournamentDetailApi }) {
  const t = useTranslations("torneos.entry")
  const ev = detail.event
  if (!ev) return null
  const open = detail.status === "draft" || detail.status === "registration"
  if (!open || ev.viewerIsMember || detail.viewerParticipantId != null) return null

  return (
    <div className="cut-seal cut-seal-edge [--cut-line:var(--warn)] [--cut:8px] mb-6 flex flex-wrap items-center gap-3 border border-solid border-warn bg-warn-soft px-4 py-3">
      <Icon name="alert" size={16} className="flex-none text-warn" />
      <span className="flex-1 font-body text-14 text-txt">
        {t("eventGate", { event: ev.title })}
      </span>
      <Button size="sm" variant="pri" href={`/eventos/${ev.id}`}>
        {t("eventGateCta")}
      </Button>
    </div>
  )
}

/**
 * Registering is an intention; entering is the commitment the pairings are
 * built from. The server sends exactly what is still missing, so this is a
 * checklist rather than a second implementation of the rule.
 */
function EntryChecklist({
  detail,
  onChange,
}: {
  detail: TournamentDetailApi
  onChange: () => void
}) {
  const t = useTranslations("torneos.entry")
  const { dateTime } = useFormat()
  if (detail.viewerParticipantId == null) return null
  if (detail.status !== "draft" && detail.status !== "registration") return null

  // Resolution can happen at an entry deadline, well before the start: from
  // then on this player is out of the field but can still fix what they were
  // missing, so say so instead of showing the ordinary pending copy.
  const me = detail.participants.find(
    (p) => p.id === detail.viewerParticipantId,
  )
  const droppedOut = me?.status === "dropped"

  const gaps = detail.viewerEntryGaps ?? []
  const steps: { key: string; done: boolean }[] = [
    { key: "registered", done: true },
    ...(detail.teamsheetRequired
      ? [{ key: "teamsheet", done: !gaps.includes("teamsheet") }]
      : []),
    { key: "checkin", done: !gaps.includes("check-in") },
  ]
  const entered = gaps.length === 0 && !droppedOut

  return (
    <div
      className={cn(
        "cut-seal cut-seal-edge [--cut:8px] mb-6 border border-solid px-4 py-3",
        droppedOut
          ? "[--cut-line:var(--bad)] border-bad bg-bad-soft"
          : entered
          ? "[--cut-line:var(--ok)] border-ok bg-ok-soft"
          : "[--cut-line:var(--accent-line)] border-accent-line bg-accent-soft",
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <Icon
          name={droppedOut ? "alert" : entered ? "check" : "clock"}
          size={16}
          className={cn(
            "flex-none",
            droppedOut ? "text-bad" : entered ? "text-ok" : "text-accent-bright",
          )}
        />
        <span className="font-body text-14 font-semibold text-txt">
          {droppedOut
            ? t("droppedTitle")
            : entered
              ? t("enteredTitle")
              : t("pendingTitle")}
        </span>
      </div>
      {/* Done in green, everything else neutral: green is the only colour in
          the row, so what is left to do reads without parsing the labels. */}
      <ul className="flex flex-wrap gap-2">
        {steps.map((s) => (
          <li key={s.key}>
            <Badge
              tone={s.done ? "ok" : "default"}
              className="inline-flex items-center gap-1.5"
            >
              <Icon
                name={s.done ? "check" : "minus"}
                size={11}
                className="flex-none"
              />
              {t(`step.${s.key}`)}
            </Badge>
          </li>
        ))}
      </ul>
      {!entered && (
        <p className="mt-2 font-body text-13 leading-[1.45] text-txt-muted">
          {droppedOut
            ? t("droppedLead")
            : detail.entryDeadline
              ? t("pendingLeadDeadline", {
                  date: dateTime(detail.entryDeadline, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }),
                })
              : t("pendingLead")}
        </p>
      )}
      {detail.teamsheetRequired && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-solid border-line pt-3">
          <TeamsheetButton
            tournamentId={detail.id}
            sheet={detail.viewerTeamsheet}
            onSaved={onChange}
          />
          <TeamsheetViewButton sheet={detail.viewerTeamsheet} />
        </div>
      )}
    </div>
  )
}

/**
 * Every entrant's sheet, on a tournament that publishes them.
 *
 * Purely payload-driven: the server only fills `participants[].teamsheet` when
 * this viewer is allowed to read it AND the tournament has started, so there is
 * no visibility rule to re-implement here — sheets present means show them.
 */
function OpenTeamsheets({ detail }: { detail: TournamentDetailApi }) {
  const t = useTranslations("torneos.teamsheet")
  const withSheets = detail.participants.filter((p) => p.teamsheet?.length)
  if (!withSheets.length) return null

  return (
    <details className="group mb-6 border border-solid border-line bg-panel" open>
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-mono text-11 font-semibold uppercase tracking-caps text-txt-muted">
        {t("rosterTitle", { count: withSheets.length })}
        <span className="transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="grid gap-1.5 border-t border-solid border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
        {withSheets.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-2 border border-solid border-line bg-base px-3 py-2"
          >
            <span className="min-w-0 flex-1 truncate font-body text-13">{p.name}</span>
            <TeamsheetViewButton sheet={p.teamsheet} name={p.name} />
          </div>
        ))}
      </div>
    </details>
  )
}

/** Link the signed-in participant straight to their playable match. */
function MyMatchBanner({ detail }: { detail: TournamentDetailApi }) {
  const t = useTranslations("torneos.detail")
  if (detail.myMatchId == null) return null
  return (
    <Link
      href={`/torneos/${detail.slug}/partida/${detail.myMatchId}`}
      // A notice strip, so it takes Banner's `cut-seal` shape rather than the
      // pill parallelogram. It stays a hand-built <Link> because Banner has no
      // clickable form — the shape is what had to stop diverging.
      className="cut-seal cut-seal-edge [--cut-line:var(--accent-line)] [--cut:8px] mb-6 flex items-center gap-3 border border-solid border-accent-line bg-accent-soft px-4 py-3 transition-opacity hover:opacity-85"
    >
      <Icon name="zap" size={16} className="flex-none text-accent-bright" />
      <span className="flex-1 font-body text-14 font-semibold text-txt">
        {t("myMatchBanner")}
      </span>
      <span className="font-mono text-11 font-semibold uppercase tracking-caps text-accent-bright">
        {t("myMatchCta")}
      </span>
    </Link>
  )
}

/** Check-in/out while the admin has the window open (registered players only). */
function CheckInButton({
  detail,
  onChange,
}: {
  detail: TournamentDetailApi
  onChange: () => void
}) {
  const t = useTranslations("torneos.checkin")
  const [busy, setBusy] = useState(false)
  if (!detail.checkInOpen || detail.viewerParticipantId == null) return null
  const me = detail.participants.find((p) => p.id === detail.viewerParticipantId)
  const checkedIn = me?.checkedIn ?? false

  const toggle = async () => {
    setBusy(true)
    const r = checkedIn
      ? await TournamentsService.checkOut(detail.id)
      : await TournamentsService.checkIn(detail.id)
    setBusy(false)
    if (r.error) toast.error(r.error)
    else {
      toast.success(checkedIn ? t("toastUndo") : t("toastDone"))
      onChange()
    }
  }

  return (
    <Button size="sm" variant={checkedIn ? "default" : "pri"} icon="check" disabled={busy} onClick={toggle}>
      {checkedIn ? t("undoCheckin") : t("doCheckin")}
    </Button>
  )
}

/** Leaderboard tournaments: submit/replace my score with optional evidence. */
function SubmitScoreButton({
  detail,
  onChange,
}: {
  detail: TournamentDetailApi
  onChange: () => void
}) {
  const t = useTranslations("torneos.score")
  const [open, setOpen] = useState(false)
  const [score, setScore] = useState<number | "">("")
  const [meta, setMeta] = useState("")
  const [busy, setBusy] = useState(false)

  const eligible =
    detail.format === "leaderboard" &&
    (detail.status === "live" ||
      (detail.status === "registration" && detail.registrationOpen))
  if (!eligible) return null

  const submit = async () => {
    if (score === "") return toast.error(t("validationRequired"))
    setBusy(true)
    const r = await TournamentsService.submitScore(detail.id, {
      score,
      meta: meta.trim() || undefined,
    })
    setBusy(false)
    if (r.error) toast.error(r.error)
    else {
      toast.success(t("toastOk"))
      setOpen(false)
      setScore("")
      setMeta("")
      onChange()
    }
  }

  return (
    <>
      <Button size="sm" variant="pri" icon="chart" onClick={() => setOpen(true)}>
        {t("submitBtn")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("modalTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button variant="pri" size="sm" disabled={busy} onClick={submit}>{t("submit")}</Button>
          </div>
        }
      >
        <div className="grid gap-3">
          <Field label={detail.unit ? t("fieldLabelWithUnit", { unit: detail.unit }) : t("fieldLabel")}>
            <Input
              type="number"
              min={0}
              value={score}
              onChange={(e) => setScore(e.target.value === "" ? "" : Math.max(0, +e.target.value))}
            />
          </Field>
          <Field label={t("evidenceLabel")}>
            <Input value={meta} onChange={(e) => setMeta(e.target.value)} placeholder={t("evidencePlaceholder")} />
          </Field>
          <p className="font-mono text-11 leading-[1.5] text-txt-dim">
            {t("note")}
          </p>
        </div>
      </Modal>
    </>
  )
}


/**
 * Rules and prizes as the organiser wrote them. Plain text with the line
 * breaks kept — the same treatment an event description gets, so organisers
 * see one behaviour everywhere they type long copy.
 */
function TextPanel({ title, icon, body, accent }: { title: string; icon: "list" | "trophy"; body: string; accent?: boolean }) {
  return (
    <Panel
      title={
        <span className="inline-flex items-center gap-2">
          <Icon name={icon} size={15} className="flex-none text-accent" />
          {title}
        </span>
      }
      className={cn(accent && "border-t-[3px] border-t-accent")}
    >
      <p className="whitespace-pre-line font-body text-15/[1.65] text-txt-muted text-pretty [overflow-wrap:anywhere]">{body}</p>
    </Panel>
  )
}

/**
 * Everyone in the field. People appear as PlayerChips (linking to their
 * profile); teams keep the entrant row, which carries tag and roster size.
 * Before the start this is the roster, so its empty state invites signing up.
 */
function ParticipantsPanel({ detail }: { detail: TournamentDetailApi }) {
  const t = useTranslations("torneos")
  const tLb = useTranslations("leaderboard")
  const { session } = useBoffSession()
  const viewerHandle = session?.user?.name ?? null
  const list = detail.participants
  const championId = detail.champion?.id ?? null

  return (
    <Panel
      title={t("detail.rosterTitle", { count: list.length })}
      aside={
        // Spots only matter while people can still join.
        detail.maxParticipants && (detail.status === "registration" || detail.status === "draft") ? (
          <span className="font-mono text-11 text-txt-dim">
            {t("detail.spotsLeft", { count: Math.max(0, detail.maxParticipants - list.length) })}
          </span>
        ) : undefined
      }
    >
      {list.length === 0 ? (
        <Empty size="panel" icon="users" title={t("detail.rosterEmptyTitle")} lead={t("detail.rosterEmptyLead")} />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0 [grid-template-columns:repeat(auto-fill,minmax(min(100%,13.5rem),1fr))]">
          {list.map((p) => {
            const out = p.status !== "active"
            const isYou = detail.viewerParticipantId === p.id || (!!viewerHandle && p.handle === viewerHandle)
            return (
              <li
                key={p.id}
                className={cn(
                  "flex min-w-0 items-center gap-2 border border-solid border-line bg-panel-2 px-3 py-2",
                  p.id === championId && "border-accent-line bg-accent-soft",
                  isYou && "shadow-[inset_3px_0_0_var(--accent)]",
                )}
              >
                {p.kind === "team" ? (
                  <TnEntrant c={A.comp(p)!} />
                ) : (
                  <PlayerChip
                    name={p.name}
                    handle={p.handle}
                    avatarUrl={p.avatar}
                    size="sm"
                    isYou={isYou}
                    youLabel={tLb("you")}
                    podium={p.id === championId}
                    sub={
                      p.id === championId
                        ? t("detail.champion")
                        : out
                          ? t(`detail.entrantStatus.${p.status}`)
                          : p.seed != null
                            ? t("bracket.seed", { seed: p.seed })
                            : undefined
                    }
                    className="min-w-0"
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
