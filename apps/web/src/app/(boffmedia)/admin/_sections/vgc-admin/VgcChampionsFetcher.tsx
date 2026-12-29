"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Banner, Button, Checkbox, Empty, Field, Input, LoadingState, Table, toast } from "@boffmedia/ui"
import {
  AvAction,
  AvCell,
  AvJobStatusTag,
  AvMoreMenu,
  AvProgressBar,
  AvRowActions,
  AvStateIcon,
  type AvJobStatus,
} from "../../_components/ui/av-kit"
import { AV_FORM, AvFormActions, AvSidePanel } from "../../_components/ui/av-frame"
import {
  BatchFetchResult,
  ChampionsRegulation,
  VgcMetaService,
  VgcRegulationsAdminService,
} from "@/services/api/boffmedia/vgcService"
import { orThrow } from "@/services/http/core"
import { useBoffSession } from "@/services/useBoffSession"
import { usePolling } from "../../_components/hooks/usePolling"
import type { VgcSource } from "./VgcMetaPanel"

const POLLING_INTERVAL_MS = 2000

const importState = (r: ChampionsRegulation): { status: AvJobStatus; label: string } => {
  switch (r.importStatus) {
    case "running_csv":
      return { status: "running", label: "champions.statusRunningCsv" }
    case "running_pastes":
      return { status: "running", label: "champions.statusRunningPastes" }
    case "done":
      return { status: "done", label: "champions.statusDone" }
    case "error":
      return { status: "error", label: "champions.statusError" }
    default:
      return { status: "idle", label: "champions.statusNoData" }
  }
}

export function useVgcChampions(): VgcSource {
  const t = useTranslations("admin.vgc")
  const tCrud = useTranslations("admin.crud")
  const { session } = useBoffSession()
  const token = session?.user?.accessToken ?? ""

  const [available, setAvailable] = useState<ChampionsRegulation[]>([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState<string | null>(null)
  const [fetchingPastes, setFetchingPastes] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  /** The side panel: closed, blank, or the regulation it was opened from. */
  const [panel, setPanel] = useState<string | "new" | null>(null)
  const [addingRegulation, setAddingRegulation] = useState(false)

  const [newRegulationId, setNewRegulationId] = useState("")
  const [newFormatId, setNewFormatId] = useState("")
  const [newName, setNewName] = useState("")
  const [newGid, setNewGid] = useState("")
  const [newActive, setNewActive] = useState(true)

  useEffect(() => {
    const existing = available.find((r) => r.id === newRegulationId.trim())
    if (!existing) return
    if (!newFormatId) setNewFormatId(existing.formatId ?? "")
    if (!newName) setNewName(existing.name ?? "")
    if (!newGid) setNewGid(existing.vgcPastesGid ?? "")
  }, [newRegulationId, available])

  // formatId defaults to id server-side; showing that here keeps the two fields
  // from looking like two unrelated things you must both invent.
  const effectiveFormatId = newFormatId.trim() || newRegulationId.trim()

  const clearForm = () => {
    setNewRegulationId("")
    setNewFormatId("")
    setNewName("")
    setNewGid("")
    setNewActive(true)
  }

  const loadIntoForm = (r: ChampionsRegulation) => {
    setNewRegulationId(r.id)
    setNewFormatId(r.formatId ?? "")
    setNewName(r.name ?? "")
    setNewGid(r.vgcPastesGid ?? "")
    setNewActive(Boolean(r.active ?? true))
    setError(null)
    setPanel(r.id)
  }

  const loadAvailable = (silent = false) => {
    if (!silent) setLoading(true)
    // Admin list, not the public one: `active: false` regulations must stay
    // visible here or there is no way to switch one back on.
    const request = token
      ? VgcRegulationsAdminService.getAllRegulations(token)
      : VgcMetaService.getRegulations()
    orThrow(request)
      .then((data) => setAvailable(data ?? []))
      .catch(() => setError(t("champions.loadErr")))
      .finally(() => {
        setLoaded(true)
        if (!silent) setLoading(false)
      })
  }

  useEffect(() => {
    loadAvailable()
  }, [token])

  usePolling(() => loadAvailable(true), POLLING_INTERVAL_MS, !!(refreshing || fetchingPastes))

  const handleRefresh = async (regulationId: string) => {
    setRefreshing(regulationId)
    setError(null)
    if (!token) {
      setError(t("invalidSession"))
      setRefreshing(null)
      return
    }
    try {
      const data = await orThrow(VgcMetaService.refreshChampions(regulationId, token))
      const msg = t("champions.importOk", { count: data?.count ?? 0, id: regulationId })
      toast({ msg, tone: "ok" })
      loadAvailable()
    } catch {
      const msg = t("champions.importErr")
      setError(msg)
      toast.error(msg)
    } finally {
      setRefreshing(null)
    }
  }

  const handleFetchPastes = async (regulationId: string) => {
    setFetchingPastes(regulationId)
    setError(null)
    if (!token) {
      setError(t("invalidSession"))
      setFetchingPastes(null)
      return
    }
    try {
      const r = (await orThrow(VgcMetaService.fetchChampionsPastes(regulationId, token))) as BatchFetchResult | undefined
      const msg = r
        ? t("champions.pastesOk", { fetched: r.fetched, cached: r.cached, failed: r.failed, total: r.total })
        : t("champions.pastesOkSimple", { id: regulationId })
      toast({ msg, tone: "ok" })
    } catch {
      const msg = t("champions.pastesErr")
      setError(msg)
      toast.error(msg)
    } finally {
      loadAvailable(true)
      setFetchingPastes(null)
    }
  }

  const handleUpsertRegulation = async () => {
    setError(null)
    if (!token) {
      setError(t("invalidSession"))
      return
    }
    if (!newRegulationId.trim() || !newName.trim()) {
      setError(t("champions.missingFields"))
      return
    }
    setAddingRegulation(true)
    try {
      await orThrow(VgcRegulationsAdminService.upsertRegulation(
        {
          id: newRegulationId.trim(),
          formatId: effectiveFormatId,
          name: newName.trim(),
          active: newActive,
          ...(newGid.trim() ? { vgcPastesGid: newGid.trim() } : {}),
        },
        token,
      ))
      const msg = t("champions.saveOk", { id: newRegulationId.trim() })
      toast({ msg, tone: "ok" })
      clearForm()
      setPanel(null)
      loadAvailable(true)
      window.dispatchEvent(new CustomEvent("vgc-regulations-updated"))
    } catch (e) {
      // The API rejects an unknown formatId with a Spanish userMessage listing
      // the valid ones — far more useful than the generic fallback.
      const userMessage = (e as { userMessage?: string })?.userMessage
      const msg = userMessage ?? t("champions.saveErr")
      setError(msg)
      toast.error(msg)
    } finally {
      setAddingRegulation(false)
    }
  }

  const alert = error && (
    <Banner tone="bad" className="mb-4">
      {error}
    </Banner>
  )
  const inactive = available.filter((r) => !r.active).length
  const editing = available.find((r) => r.id === panel)

  return {
    count: loaded ? available.length : undefined,
    meta: available.length > 0 && (
      <>
        <span>{t("champions.activeCount", { count: available.length - inactive })}</span>
        {inactive > 0 && <span>{t("champions.inactiveCount", { count: inactive })}</span>}
      </>
    ),
    actions: (
      <Button
        icon="plus"
        variant={panel ? "default" : "pri"}
        disabled={panel === "new"}
        onClick={() => {
          clearForm()
          setError(null)
          setPanel("new")
        }}
      >
        {t("champions.registerTitle")}
      </Button>
    ),
    side: (
      <AvSidePanel
        key={panel ?? "closed"}
        open={panel !== null}
        onClose={() => setPanel(null)}
        title={editing ? editing.name : t("champions.registerTitle")}
        description={editing ? undefined : t("champions.intro")}
      >
        <form
          noValidate
          className={AV_FORM}
          onSubmit={(e) => {
            e.preventDefault()
            void handleUpsertRegulation()
          }}
        >
          <Field label={t("champions.idLabel")} hint={t("champions.idHint")}>
            <Input value={newRegulationId} onChange={(e) => setNewRegulationId(e.target.value)} placeholder="gen9vgc2026regf" />
          </Field>
          <Field label={t("champions.nameLabel")} hint={t("champions.nameHint")}>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} />
          </Field>
          <Field label={t("champions.formatLabel")} hint={t("champions.formatHint")}>
            <Input
              value={newFormatId}
              onChange={(e) => setNewFormatId(e.target.value)}
              placeholder={effectiveFormatId || t("champions.formatPlaceholder")}
            />
          </Field>
          <Field label={t("champions.gidLabel")} hint={t("champions.gidHint")}>
            <Input value={newGid} onChange={(e) => setNewGid(e.target.value)} />
          </Field>
          <div>
            <Checkbox checked={newActive} onChange={setNewActive} label={t("champions.activeLabel")} />
            <p className="m-0 mt-1.5 font-body text-13 leading-normal text-txt-muted">{t("champions.activeHint")}</p>
          </div>
          {alert}
          <AvFormActions
            submitLabel={addingRegulation ? t("champions.saving") : t("champions.save")}
            submitting={addingRegulation}
            onCancel={() => setPanel(null)}
          />
        </form>
      </AvSidePanel>
    ),
    body: (
      <>
        {!panel && alert}
        {available.length === 0 ? (
          loading || !loaded ? (
            <LoadingState size="panel" title={t("loading")} />
          ) : error ? null : (
            <Empty size="panel" icon="book" title={t("champions.empty")} description={t("champions.emptyLead")} />
          )
        ) : (
          <Table
            dense
            foldBelow="lg"
            columns={[
              { label: t("champions.colRegulation"), key: "regulation", width: "38%", className: "max-w-0", fold: "title" },
              { label: t("champions.colTeams"), key: "teams", align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
              { label: t("champions.colStatus"), key: "status", width: "24%", fold: "status" },
              { label: tCrud("actions"), key: "actions", srOnly: true, align: "right", fold: "value" },
            ]}
            rows={available.map((regulation) => {
              const hasData = (regulation.importTeamCount ?? 0) > 0
              const isRefreshing = refreshing === regulation.id
              const isFetching = fetchingPastes === regulation.id
              const state = importState(regulation)
              const total = regulation.importTeamCount ?? 0
              const fetched = regulation.importFetchedCount ?? 0
              const importTeams = {
                label: t("champions.importCsv"),
                icon: "refresh" as const,
                disabled: isRefreshing || isFetching || !regulation.vgcPastesGid,
                onSelect: () => void handleRefresh(regulation.id),
              }
              const pastes = {
                label: t("champions.fetchPastes"),
                icon: "download" as const,
                disabled: !hasData || isRefreshing || isFetching || !regulation.vgcPastesGid,
                onSelect: () => void handleFetchPastes(regulation.id),
              }
              const edit = {
                label: tCrud("editAction"),
                icon: "edit" as const,
                onSelect: () => loadIntoForm(regulation),
              }
              return {
                id: regulation.id,
                regulation: (
                  <div className="py-2">
                    <AvCell
                      className="py-0"
                      title={
                        <span className="flex items-center gap-2">
                          {regulation.name}
                          {!regulation.active && <AvStateIcon icon="eyeOff" label={t("champions.inactiveTag")} />}
                        </span>
                      }
                      sub={[
                        regulation.id,
                        regulation.formatId !== regulation.id && regulation.formatId,
                        !regulation.vgcPastesGid && t("champions.noSheet"),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    />
                    {regulation.importError && (
                      <p className="m-0 font-body text-13 font-normal leading-snug text-bad-fg">{regulation.importError}</p>
                    )}
                  </div>
                ),
                teams: total || <span className="text-txt-dim">0</span>,
                status: (
                  <div className="flex flex-col gap-1.5">
                    <AvJobStatusTag
                      status={isRefreshing || isFetching ? "running" : state.status}
                      label={
                        state.status === "running" || !(isRefreshing || isFetching)
                          ? t(state.label)
                          : t(isRefreshing ? "champions.statusRunningCsv" : "champions.statusRunningPastes")
                      }
                    />
                    {regulation.importStatus === "running_pastes" && total > 0 && (
                      <AvProgressBar
                        value={fetched}
                        max={total}
                        label={t("progress", { have: fetched, total })}
                        className="w-40"
                      />
                    )}
                  </div>
                ),
                actions: (
                  <AvRowActions>
                    <span className="flex items-center gap-0.5 max-lg:hidden">
                      <Button
                        size="sm"
                        icon={importTeams.icon}
                        className="mr-1.5"
                        loading={isRefreshing}
                        disabled={importTeams.disabled}
                        onClick={importTeams.onSelect}
                      >
                        {importTeams.label}
                      </Button>
                      <AvAction name="edit" aria-label={edit.label} onClick={edit.onSelect} />
                      <AvMoreMenu items={[pastes]} />
                    </span>
                    <span className="lg:hidden">
                      <AvMoreMenu items={[importTeams, edit, pastes]} />
                    </span>
                  </AvRowActions>
                ),
              }
            })}
            rowKey={(r) => String(r.id)}
            isCurrent={(r) => r.id === panel}
          />
        )}
      </>
    ),
  }
}
