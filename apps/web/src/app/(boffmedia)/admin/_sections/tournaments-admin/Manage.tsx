"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, ConfirmDialog, Empty, ErrorState, LoadingState, Tabs, toast } from "@boffmedia/ui"
import { AvFrame } from "../../_components/ui/av-frame"
import { AvMoreMenu, AvViewLink } from "../../_components/ui/av-kit"
import { useTournament } from "@/hooks/tournaments/useTournament"
import {
  TournamentsService,
  type TnMatchApi,
  type TnPhaseApi,
  type TnStatus,
} from "@/services/api/boffmedia/tournamentsService"
import { fieldStats, livePhase, matchStats, nextAction, registrationIsOpen } from "./lifecycle"
import { GenerateDialog } from "./GenerateDialog"
import { OverviewTab, type OverviewActions } from "./OverviewTab"
import { ConfigTab } from "./ConfigTab"
import { AddEntrantPanel, EntrantsPanel } from "./EntrantsPanel"
import { MatchesTab } from "./MatchesTab"
import { PhasePanel } from "./PhasesEditor"
import { MetaIcon, TournamentTag, useTournamentDate } from "./parts"

export type ManageTab = "overview" | "config" | "participants" | "matches"
export const MANAGE_TABS: ManageTab[] = ["overview", "config", "participants", "matches"]

type Confirm =
  | { kind: "finalize" }
  | { kind: "delete" }
  | { kind: "cancelTournament" }
  | { kind: "resolve"; entered: number; dropped: number }
  | null

/**
 * The control room for one tournament. The header says where it is and what
 * comes next; the tabs split the work by concern so nothing irrelevant to the
 * current stage sits on screen.
 */
export function Manage({
  slug,
  tab,
  onTab,
  onBack,
}: {
  slug: string
  tab: ManageTab
  onTab: (tab: ManageTab) => void
  onBack: () => void
}) {
  const t = useTranslations("tournaments")
  const { tournament: tn, isLoading, error, notFound, refetch } = useTournament(slug)
  const date = useTournamentDate()
  const [matches, setMatches] = useState<TnMatchApi[]>([])
  const [genOpen, setGenOpen] = useState(false)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [busy, setBusy] = useState(false)
  // What the side panel holds. Each tab has at most one kind, so changing tab closes it.
  const [panel, setPanel] = useState<{ kind: "entrant" } | { kind: "phase"; phase: TnPhaseApi } | null>(null)
  useEffect(() => setPanel(null), [tab])

  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [syncFailed, setSyncFailed] = useState(false)
  const lastLoad = useRef(0)
  const loadMatches = useCallback(async () => {
    const request = ++lastLoad.current
    try {
      const r = await TournamentsService.getMatches(slug)
      if (request !== lastLoad.current) return
      if (!r.success || !r.data) {
        setSyncFailed(true)
        return
      }
      setMatches(r.data)
      setLastSync(new Date())
      setSyncFailed(false)
    } catch {
      if (request === lastLoad.current) setSyncFailed(true)
    }
  }, [slug])
  useEffect(() => {
    setMatches([])
    setLastSync(null)
    setSyncFailed(false)
    return () => { lastLoad.current++ }
  }, [slug])
  // Refresh the flat table list on every detail poll, even if the status is unchanged.
  useEffect(() => { if (tn) void loadMatches() }, [loadMatches, tn])
  const refreshAll = useCallback(() => { void refetch() }, [refetch])

  const back = { label: t("title"), onClick: onBack }
  // A refetch keeps the screen: it runs every 20 s on a live tournament and
  // after every action, and unmounting would drop whatever is being typed.
  if (!tn) {
    return (
      <AvFrame title={t("singularTitle")} back={back}>
        {isLoading ? (
          <LoadingState size="panel" />
        ) : notFound || !error ? (
          <Empty size="panel" icon="sword" title={t("notFound")} />
        ) : (
          <ErrorState size="panel" title={t("loadError")} description={error} onRetry={refetch} />
        )}
      </AvFrame>
    )
  }

  // ── actions ────────────────────────────────────────────────────────────────
  const setStatus = async (status: TnStatus, okMsg?: string) => {
    if (status === "live") {
      const current = await TournamentsService.entryPreview(tn.id)
      if (!current.success || !current.data) { toast.error(t("previewError")); return false }
      const entered = current.data.entered.length
      if (entered !== livePhase(tn)?.entrantCount) {
        toast.error(t("previewChanged"))
        setGenOpen(true)
        return false
      }
      if (!window.confirm(t("reviewPublish", { entered, dropped: current.data.dropped.length }))) return false
    }
    const r = await TournamentsService.setStatus(tn.id, status)
    if (!r.success) {
      toast.error(status === "live" ? t("previewChanged") : r.userMessage ?? r.error ?? t("previewError"))
      if (status === "live") setGenOpen(true)
      return false
    }
    toast.success(okMsg ?? t("statusUpdated", { status: t(`statusLabel.${status}`) }))
    refreshAll()
    return true
  }
  const toggleRegistration = async () => {
    const opening = !registrationIsOpen(tn)
    if (opening && tn.status === "draft") {
      const st = await TournamentsService.setStatus(tn.id, "registration")
      if (st.error) return toast.error(st.error)
    }
    const r = await TournamentsService.update(tn.id, { registrationOpen: opening })
    if (r.error) toast.error(r.error)
    else { toast.success(opening ? t("regNowOpen") : t("regNowClosed")); refreshAll() }
  }
  const toggleCheckIn = async () => {
    const r = await TournamentsService.update(tn.id, { checkInOpen: !tn.checkInOpen })
    if (r.error) toast.error(r.error)
    else { toast.success(tn.checkInOpen ? t("closeCheckIn") : t("openCheckIn")); refreshAll() }
  }
  const askResolve = async () => {
    const pv = await TournamentsService.entryPreview(tn.id)
    setConfirm({
      kind: "resolve",
      entered: pv.data?.entered.length ?? 0,
      dropped: pv.data?.dropped.length ?? 0,
    })
  }
  const advance = async () => {
    const r = await TournamentsService.advance(tn.id)
    if (!r.success) toast.error(r.userMessage ?? r.error ?? t("previewError")); else { toast.success(t("advancePhase")); refreshAll() }
  }
  const runConfirm = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === "finalize") await setStatus("completed")
      else if (confirm.kind === "cancelTournament") await setStatus("cancelled", t("tournamentCancelled"))
      else if (confirm.kind === "resolve") {
        const r = await TournamentsService.resolveEntries(tn.id)
        if (r.error) toast.error(r.error)
        else { toast.success(t("fieldResolved", { dropped: r.data?.dropped.length ?? 0 })); refreshAll() }
      } else if (confirm.kind === "delete") {
        const r = await TournamentsService.remove(tn.id)
        if (r.error) { toast.error(r.error); return }
        toast(t("tournamentDeleted"))
        onBack()
        return
      }
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  // ── next action ────────────────────────────────────────────────────────────
  const next = nextAction(tn, matches)
  const genLabel = next?.kind === "generate" && next.round
    ? t("generateRound", { done: next.round.next, total: next.round.total })
    : t("generate")
  const primary = (() => {
    switch (next?.kind) {
      case "openReg": return { label: t("openReg"), icon: "check" as const, run: toggleRegistration }
      case "generate": return { label: genLabel, icon: "bolt" as const, run: () => setGenOpen(true) }
      case "publish": return { label: t("publish"), icon: "play" as const, run: () => setStatus("live") }
      case "report": return { label: t("next.report", { count: next.count }), icon: "edit" as const, run: () => onTab("matches") }
      case "advance": return { label: t("advancePhase"), icon: "bolt" as const, run: advance }
      case "finalize": return { label: t("finalize"), icon: "trophy" as const, run: () => setConfirm({ kind: "finalize" }) }
      case "reopen": return { label: t("next.reopen"), icon: "refresh" as const, run: () => setStatus("draft") }
      default: return null
    }
  })()

  const overviewActions: OverviewActions = {
    toggleRegistration,
    toggleCheckIn,
    resolveField: askResolve,
    openGenerate: () => setGenOpen(true),
    publish: () => setStatus("live"),
    goTab: onTab,
  }

  const fs = fieldStats(tn)
  const ms = matchStats(matches)
  const tabs = [
    { value: "overview", label: t("tabOverview") },
    { value: "config", label: t("tabConfig") },
    { value: "participants", label: t("tabParticipants"), count: fs.registered },
    { value: "matches", label: t("tabMatches"), count: ms.ready || undefined },
  ]
  const lp = livePhase(tn)
  const played = lp?.format === "swiss" ? (lp.view.rounds?.length ?? 0) : 0
  // One main action per screen: the settings form and the side panel have
  // their own, and the results button is no use on the screen it leads to.
  const showPrimary = primary && !(next?.kind === "report" && tab === "matches")
  const primaryIsMain = tab !== "config" && panel === null
  const canCancel = tn.status !== "completed" && tn.status !== "cancelled"

  return (
    <AvFrame
      view={tab}
      title={tn.name}
      back={back}
      meta={
        <>
          <TournamentTag status={tn.status} registrationOpen={tn.registrationOpen} />
          {tn.status === "live" && played > 0 && lp?.rounds && <span>{t("roundOf", { n: played, total: lp.rounds })}</span>}
          <span>{t("entrantsN", { count: fs.registered })}</span>
          <span>{date(tn.startDate, { time: true }) ?? t("noDate")}</span>
          {tn.champion && (
            <span className="inline-flex items-center gap-1.5 text-txt">
              <MetaIcon name="trophy" />
              {t("championIs", { name: tn.champion.name })}
            </span>
          )}
        </>
      }
      actions={
        <>
          <AvViewLink compact href={`/torneos/${tn.slug}`} label={t("viewPage")} />
          <AvMoreMenu
            items={[
              ...(canCancel
                ? [{ label: t("cancelTournament"), icon: "x" as const, onSelect: () => setConfirm({ kind: "cancelTournament" }) }]
                : []),
              { label: t("deleteTournament"), icon: "trash", danger: true, onSelect: () => setConfirm({ kind: "delete" }) },
            ]}
          />
          {showPrimary && (
            <Button variant={primaryIsMain ? "pri" : "default"} icon={primary.icon} onClick={primary.run}>{primary.label}</Button>
          )}
        </>
      }
      tabs={
        <Tabs
          aria-label={tn.name}
          tabs={tabs}
          value={tab}
          onChange={(v) => onTab(v as ManageTab)}
          className="border-b-0 max-md:-mx-4 max-md:overflow-x-auto max-md:overflow-y-hidden max-md:px-4 max-md:[scrollbar-width:none]"
        />
      }
      side={
        panel?.kind === "entrant" ? (
          <AddEntrantPanel detail={tn} onClose={() => setPanel(null)} onChange={refreshAll} />
        ) : panel?.kind === "phase" ? (
          <PhasePanel
            key={panel.phase.id}
            detail={tn}
            phase={panel.phase}
            onClose={() => setPanel(null)}
            onChange={() => { setPanel(null); refreshAll() }}
          />
        ) : null
      }
    >
      {tab === "overview" && (
        <OverviewTab tn={tn} matches={matches} actions={overviewActions}
          sync={{ at: lastSync, failed: syncFailed || !!error, retry: refreshAll }} />
      )}
      {tab === "config" && (
        <ConfigTab
          tn={tn}
          editingPhaseId={panel?.kind === "phase" ? panel.phase.id : null}
          onEditPhase={(phase) => setPanel({ kind: "phase", phase })}
          onChange={refreshAll}
        />
      )}
      {tab === "participants" && (
        <EntrantsPanel
          detail={tn}
          adding={panel?.kind === "entrant"}
          onAdd={() => setPanel({ kind: "entrant" })}
          onChange={refreshAll}
        />
      )}
      {tab === "matches" && (
        <MatchesTab
          tn={tn}
          matches={matches}
          onChanged={refreshAll}
          openGenerate={next?.kind === "generate" ? undefined : () => setGenOpen(true)}
        />
      )}

      <GenerateDialog
        open={genOpen}
        tn={tn}
        label={genLabel}
        onClose={() => setGenOpen(false)}
        onGenerated={refreshAll}
      />
      <ConfirmDialog
        open={confirm != null}
        busy={busy}
        onClose={() => setConfirm(null)}
        onConfirm={runConfirm}
        tone={confirm?.kind === "delete" || confirm?.kind === "cancelTournament" ? "bad" : "warn"}
        title={
          confirm?.kind === "finalize" ? t("confirmFinalizeTitle", { name: tn.name })
          : confirm?.kind === "delete" ? t("confirmDeleteTitle", { name: tn.name })
          : confirm?.kind === "cancelTournament" ? t("confirmCancelTitle", { name: tn.name })
          : t("confirmResolveTitle")
        }
        // "Cancel" would read as the action itself when the action is cancelling.
        cancelLabel={confirm?.kind === "cancelTournament" ? t("back") : undefined}
        confirmLabel={
          confirm?.kind === "finalize" ? t("finalize")
          : confirm?.kind === "delete" ? t("delete")
          : confirm?.kind === "cancelTournament" ? t("cancelTournament")
          : t("resolveField")
        }
        body={
          confirm?.kind === "finalize" ? t("confirmFinalize")
          : confirm?.kind === "delete" ? t("confirmDelete")
          : confirm?.kind === "cancelTournament" ? t("confirmCancel")
          : confirm?.kind === "resolve" ? t("confirmResolve", { entered: confirm.entered, dropped: confirm.dropped })
          : null
        }
      />
    </AvFrame>
  )
}
