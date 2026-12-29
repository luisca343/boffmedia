"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { use, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Badge, Banner, Button, CAPTION_11, Empty, ErrorState, Field, Input, LoadingState, Modal, Panel, SectionHeader, Tabs, toast, Icon } from "@boffmedia/ui"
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
  const query = useSearchParams()
  const { tournament: tn, isLoading, error, notFound, refetch } = useTournament(slug)

  if (isLoading && (!tn || tn.slug !== slug)) {
    return (
      <div className="wrap py-24">
        <LoadingState size="page" />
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
          <Empty icon="trophy" title={t("detail.notFound")} description={t("detail.notFoundLead")}>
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
    tn.phases?.find(p => p.id === Number(query.get("phase")))?.format ?? tn.phases?.find((p) => p.id === tn.activePhaseId)?.format ?? tn.phases?.[0]?.format ?? tn.format
  const matchTab = activeFormat === "swiss" && (query.get("tab") === "pairings" || !!query.get("round"))
  const viewTitle = matchTab ? t("swiss.pairingsTab") : BRACKET_FORMATS.has(activeFormat) ? t("detail.bracketTitle") : t("detail.standingsTitle")
  const sections = [
    { value: "overview", label: t("detail.overview") },
    ...(!preStart ? [{ value: "competition", label: t("detail.competition") }] : []),
    { value: "players", label: t("detail.players"), count: tn.participants.length },
    ...(tn.rules || tn.prizes ? [{ value: "rules", label: t("detail.info") }] : []),
  ]
  const selected = sections.find(item => item.value === query.get("section"))?.value
    ?? (preStart ? "overview" : "competition")
  const selectSection = (section: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set("section", section)
    window.history.replaceState(null, "", url)
  }

  return (
    <main className="wrap pb-[5.625rem] pt-6">
      <Link
        href="/torneos"
        className={cn(CAPTION_11, "mb-5 inline-flex min-h-6 items-center gap-2 text-txt-dim no-underline transition-colors hover:text-txt focus-ring")}
      >
        <Icon name="back" size={14} /> {t("detail.backToList")}
      </Link>

      <TorneoHero tn={tn}>
        <RegisterButton detail={tn} onChange={refetch} />
        <CheckInButton detail={tn} onChange={refetch} />
        <SubmitScoreButton detail={tn} onChange={refetch} />
      </TorneoHero>

      <EventGate detail={tn} />
      <EntryChecklist detail={tn} onChange={refetch} />
      <MyMatchBanner detail={tn} />
      {tn.status === "completed" && tn.podium.length > 0 && (
        <div className="mb-8">
          <TnPodium podium={tn.podium.map((p) => A.comp(p)!)} />
        </div>
      )}

      <Tabs
        tabs={sections}
        value={selected}
        onChange={selectSection}
        aria-label={tn.name}
        className="mb-6 max-w-full overflow-x-auto max-sm:flex-wrap max-sm:[&>button]:flex-1 max-sm:[&>button]:px-1 max-sm:[&>button]:text-12"
      />
      {selected === "overview" && (
        <div>
          <TorneoFacts tn={tn} />
          {tn.phases.length > 1 && (
            <ol className="mb-6 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {tn.phases.map(p => (
                <li key={p.id} className={cn("border border-solid bg-panel p-3", p.status === "live" && !preStart ? "border-accent" : "border-line")}>
                  <strong className="block text-14">{p.name}</strong>
                  <span className="text-13 text-txt-muted">
                    {[t(`format.${p.format}`), p.rounds && t("detail.roundCount", { n: p.rounds }),
                      p.format !== "leaderboard" && t("facts.bestOfValue", { n: p.bestOf }),
                      p.advance?.type === "record" && t("swiss.cutRecord", { maxLosses: p.advance.maxLosses ?? 0 }),
                      p.advance?.type === "top_n" && t("swiss.cutTopN", { count: p.advance.count ?? 0 }),
                      p.advance?.type==="min_points" && t("swiss.cutPoints",{count:p.advance.count??0}),
                      p.advance?.type==="asymmetric" && t("swiss.cutAsymmetric",{count:p.advance.count??0}),
                      p.advance?.type === "top_or_record" && t("swiss.cutTopOrRecord", { count: p.advance.count ?? 0, maxLosses: p.advance.maxLosses ?? 0 }),
                    ].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {tn.teamsheetRequired && (
            <p className="mb-4 text-14 text-txt-muted">{t("detail.requiresSheet")} · {t(`detail.visibility.${tn.teamsheetVisibility}`)}</p>
          )}
          {(/\bvgc\b/i.test([tn.name, tn.gameTitle, ...tn.phases.map(p => p.name)].join(" ")) || tn.teamsheetRequired) &&
            <Button size="sm" className="mb-5" href="/pokemon/vgc">{t("listing.tools")}</Button>}

        </div>
      )}

      {selected === "competition" && (
        <section aria-labelledby="tn-view-title" className="mb-8 grid gap-3">
          <SectionHeader level="panel" as="h2" id="tn-view-title" title={viewTitle} />
          <TorneoView detail={tn} />
        </section>
      )}

      {selected === "rules" && (
        <div className="mb-6 grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]">
          {tn.rules && <TextPanel title={t("detail.rulesTitle")} icon="list" body={tn.rules} />}
          {tn.prizes && <TextPanel title={t("detail.prizesTitle")} icon="trophy" body={tn.prizes} accent />}
        </div>
      )}

      {selected === "players" && (
        <>
          <OpenTeamsheets detail={tn} />
          <ParticipantsPanel detail={tn} />
        </>
      )}
    </main>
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
    <Banner
      tone="warn"
      className="mb-6"
      actions={
        <Button size="sm" variant="pri" href={`/eventos/${ev.id}`}>
          {t("eventGateCta")}
        </Button>
      }
    >
      {t("eventGate", { event: ev.title })}
    </Banner>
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
    <div className="mb-6 grid gap-3">
      <Banner
        tone={droppedOut ? "bad" : entered ? "ok" : "accent"}
        icon={droppedOut ? "alert" : entered ? "check" : "clock"}
        title={
          droppedOut
            ? t("droppedTitle")
            : entered
              ? t("enteredTitle")
              : t("pendingTitle")
        }
      >
        {!entered &&
          (droppedOut
            ? t("droppedLead")
            : detail.entryDeadline
              ? t("pendingLeadDeadline", {
                  date: dateTime(detail.entryDeadline, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }),
                })
              : t("pendingLead"))}
      </Banner>
      {/* Done in green, everything else neutral: green is the only colour in
          the row, so what is left to do reads without parsing the labels. */}
      <ul className="flex flex-wrap gap-2">
        {steps.map((s) => (
          <li key={s.key}>
            <Badge
              tone={s.done ? "ok" : "neutral"}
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
      {detail.teamsheetRequired && (
        <div className="flex flex-wrap items-center gap-2 border-t border-solid border-line pt-3">
          <TeamsheetButton
            regulation={detail.vgcRegulation}
            slug={detail.slug}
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
      <summary className={cn(CAPTION_11, "flex cursor-pointer list-none items-center justify-between px-4 py-3 text-txt-muted focus-inset")}>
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
    <Banner
      tone="accent"
      icon="zap"
      className="mb-6"
      title={t("myMatchBanner")}
      actions={
        <Button size="sm" variant="pri" href={`/torneos/${detail.slug}/partida/${detail.myMatchId}`}>
          {t("myMatchCta")}
        </Button>
      }
    />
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
  if (me?.status !== "active" || (!checkedIn && detail.viewerEntryGaps?.includes("teamsheet"))) return null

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
  if (!eligible || (detail.event && !detail.event.viewerIsMember)) return null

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
        <Empty size="panel" icon="users" title={t("detail.rosterEmptyTitle")} description={t("detail.rosterEmptyLead")} />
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
