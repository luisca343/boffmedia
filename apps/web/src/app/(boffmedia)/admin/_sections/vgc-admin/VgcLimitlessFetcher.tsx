"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Banner, Button, Empty, Field, Input, LoadingState, Select, Table, toast } from "@boffmedia/ui"
import { AvCell, AvJobStatusTag, AvProgressBar, formatAdminDate, type AvJobStatus } from "../../_components/ui/av-kit"
import { AV_FORM, AvFormActions, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame"
import {
  ChampionsRegulation,
  LimitlessTournament,
  LimitlessImportJobStatus,
  VgcMetaService,
} from "@/services/api/boffmedia/vgcService"
import { orThrow, userMessageFrom } from "@/services/http/core"
import { useBoffSession } from "@/services/useBoffSession"
import { usePolling } from "../../_components/hooks/usePolling"
import type { VgcSource } from "./VgcMetaPanel"

const POLLING_INTERVAL_MS = 3000

const JOB: Record<string, { status: AvJobStatus; label: string }> = {
  pending: { status: "queued", label: "limitless.statusPending" },
  running: { status: "running", label: "limitless.statusRunning" },
  done: { status: "done", label: "limitless.statusDone" },
  error: { status: "error", label: "limitless.statusError" },
}

export function useVgcLimitless(): VgcSource {
  const t = useTranslations("admin.vgc")
  const { session } = useBoffSession()
  const token = session?.user?.accessToken ?? ""

  const [regulations, setRegulations] = useState<ChampionsRegulation[]>([])
  const [url, setUrl] = useState("")
  const [regulationId, setRegulationId] = useState("")
  const [maxPlayers, setMaxPlayers] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tournaments, setTournaments] = useState<LimitlessTournament[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)

  const loadTournaments = (regId = regulationId) => {
    if (!regId) {
      setTournaments([])
      return
    }
    setLoadingList(true)
    VgcMetaService.getLimitlessTournaments(regId)
      .then((res) => setTournaments(res.data ?? []))
      .catch(() => {})
      .finally(() => {
        setLoadingList(false)
        setLoaded(true)
      })
  }

  const loadRegulations = () => {
    VgcMetaService.getRegulations()
      .then((res) => {
        const regs = res.data ?? []
        setRegulations(regs)
        if (!regulationId && regs.length > 0) setRegulationId(regs[0].id)
      })
      .catch(() => setError(t("limitless.loadRegErr")))
  }

  useEffect(() => {
    loadRegulations()
  }, [])

  useEffect(() => {
    const onRegulationsUpdated = () => loadRegulations()
    window.addEventListener("vgc-regulations-updated", onRegulationsUpdated)
    return () => window.removeEventListener("vgc-regulations-updated", onRegulationsUpdated)
  }, [])

  useEffect(() => {
    if (!regulationId) return
    loadTournaments(regulationId)
  }, [regulationId])

  usePolling(
    async () => {
      const runningIds = tournaments.filter((t) => t.status === "running").map((t) => t.id)
      await Promise.all(
        runningIds.map((tournamentId) =>
          VgcMetaService.getLimitlessTournamentStatus(tournamentId)
            .then((res) => {
              const job = res.data as LimitlessImportJobStatus | undefined
              if (!job) return
              setTournaments((prev) =>
                prev.map((t) =>
                  t.id === tournamentId
                    ? { ...t, status: job.status as LimitlessTournament["status"], progress: job.progress, total: job.total, errorMessage: job.errorMessage ?? null }
                    : t,
                ),
              )
            })
            .catch(() => {}),
        ),
      )
    },
    POLLING_INTERVAL_MS,
    tournaments.some((t) => t.status === "running"),
  )

  const handleSubmit = async () => {
    if (!url.trim()) {
      setError(t("limitless.noUrl"))
      return
    }
    if (!regulationId) {
      setError(t("limitless.noRegulation"))
      return
    }
    if (!token) {
      setError(t("invalidSession"))
      return
    }
    const max = maxPlayers.trim() ? parseInt(maxPlayers, 10) : undefined
    if (max !== undefined && (isNaN(max) || max < 1)) {
      setError(t("limitless.invalidMax"))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const data = await orThrow(VgcMetaService.importLimitlessTournament(url.trim(), regulationId, token, max))
      const tournamentId = data?.tournamentId
      if (tournamentId) {
        const msg = t("limitless.startedOk", { id: tournamentId })
        toast({ msg, tone: "ok" })
        setUrl("")
        setMaxPlayers("")
        setPanelOpen(false)
        loadTournaments()
      }
    } catch (e: unknown) {
      const msg = userMessageFrom(e, t("limitless.startErr"))
      setError(msg)
      toast({ msg, tone: "bad" })
    } finally {
      setSubmitting(false)
    }
  }

  const regulationOptions = regulations.map((r) => ({ value: r.id, label: r.name }))
  const running = tournaments.filter((tournament) => tournament.status === "running").length
  const alert = error && (
    <Banner tone="bad" className="mb-4">
      {error}
    </Banner>
  )

  return {
    count: loaded ? tournaments.length : undefined,
    meta: loaded && (
      <>
        <span>{t("limitless.count", { count: tournaments.length })}</span>
        {running > 0 && <span>{t("limitless.runningCount", { count: running })}</span>}
      </>
    ),
    actions: (
      <Button
        icon="download"
        variant={panelOpen ? "default" : "pri"}
        disabled={panelOpen}
        onClick={() => {
          setError(null)
          setPanelOpen(true)
        }}
      >
        {t("limitless.importTitle")}
      </Button>
    ),
    side: (
      <AvSidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={t("limitless.importTitle")}
        description={t.rich("limitless.intro", {
          a: (chunks) => (
            <a href="https://play.limitlesstcg.com" target="_blank" rel="noopener noreferrer" className="text-accent-fg hover:underline focus-ring">
              {chunks}
            </a>
          ),
        })}
      >
        <form
          noValidate
          className={AV_FORM}
          onSubmit={(e) => {
            e.preventDefault()
            void handleSubmit()
          }}
        >
          <Field label={t("limitless.urlLabel")}>
            <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://play.limitlesstcg.com/tournament/..." />
          </Field>
          <Select
            label={t("limitless.regulation")}
            hint={regulations.length === 0 ? t("limitless.noRegulation") : undefined}
            value={regulationId}
            options={regulationOptions}
            onChange={setRegulationId}
          />
          <Field label={t("limitless.maxPlayers")} hint={t("limitless.maxPlayersHint")}>
            <Input type="number" min={1} value={maxPlayers} onChange={(e) => setMaxPlayers(e.target.value)} placeholder={t("limitless.maxPlayersPlaceholder")} />
          </Field>
          {alert}
          <AvFormActions
            submitLabel={submitting ? t("limitless.importing") : t("limitless.import")}
            submitting={submitting}
            disabled={!url.trim() || !regulationId}
            onCancel={() => setPanelOpen(false)}
          />
        </form>
      </AvSidePanel>
    ),
    body: (
      <>
        {!panelOpen && alert}
        {regulations.length > 0 && (
          <AvToolbar>
            <Select
              label={t("limitless.regulation")}
              labelPosition="inside"
              value={regulationId}
              onChange={setRegulationId}
              options={regulationOptions}
              className="w-auto max-w-full"
            />
          </AvToolbar>
        )}
        {tournaments.length === 0 ? (
          loadingList ? (
            <LoadingState size="panel" title={t("loading")} />
          ) : error ? null : (
            <Empty
              size="panel"
              icon="trophy"
              title={t("limitless.empty")}
              description={t(regulations.length > 0 ? "limitless.emptyLead" : "limitless.noRegulation")}
            />
          )
        ) : (
          <Table
            dense
            foldBelow="lg"
            columns={[
              { label: t("limitless.colTournament"), key: "tournament", width: "46%", className: "max-w-0", fold: "title" },
              { label: t("limitless.colPlayers"), key: "players", align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
              { label: t("limitless.colLoaded"), key: "loaded", align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
              { label: t("limitless.colStatus"), key: "status", width: "22%", fold: "status" },
            ]}
            rows={[...tournaments]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .map((tournament) => {
                const job = JOB[tournament.status]
                return {
                  id: String(tournament.id),
                  tournament: (
                    <div className="py-2">
                      <AvCell
                        className="py-0"
                        title={tournament.name ?? tournament.limitlessId}
                        sub={[tournament.date && formatAdminDate(tournament.date), tournament.format].filter(Boolean).join(", ") || undefined}
                      />
                      {tournament.errorMessage && (
                        <p className="m-0 truncate font-body text-13 font-normal leading-snug text-bad-fg" title={tournament.errorMessage}>
                          {tournament.errorMessage}
                        </p>
                      )}
                    </div>
                  ),
                  players: tournament.playerCount ?? "—",
                  loaded: tournament.progress ? t("progress", { have: tournament.progress, total: tournament.total }) : "—",
                  status: (
                    <div className="flex flex-col gap-1.5">
                      <AvJobStatusTag status={job?.status ?? "idle"} label={job ? t(job.label) : tournament.status} />
                      {tournament.status === "running" && tournament.total > 0 && (
                        <AvProgressBar value={tournament.progress} max={tournament.total} className="w-32" />
                      )}
                    </div>
                  ),
                }
              })}
            rowKey={(r) => String(r.id)}
          />
        )}
      </>
    ),
  }
}
