"use client"

import { useEffect, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Banner,
  Button,
  CAPTION_11,
  Checkbox,
  ConfirmDialog,
  Empty,
  Field,
  Icon,
  Input,
  LoadingState,
  Select,
  StatusTag,
  Table,
  toast,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { AvAction, AvCell, AvMoreMenu, AvRowActions, formatAdminDate } from "../../_components/ui/av-kit"
import { AV_FORM, AvFormActions, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame"
import { ChampionsRegulation, SmogonSnapshot, VgcMetaService } from "@/services/api/boffmedia/vgcService"
import { orThrow } from "@/services/http/core"
import { useBoffSession } from "@/services/useBoffSession"
import type { VgcSource } from "./VgcMetaPanel"

const CUTOFF_OPTIONS = [0, 1500, 1630, 1760]

/** Smogon publishes a month once it is over, so the last whole one is the newest there can be. */
function lastWholeMonth(): string {
  const d = new Date()
  d.setDate(0)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function monthLabel(month: string, locale: string, style: "short" | "long"): string {
  const date = new Date(`${month}-01T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return month
  return new Intl.DateTimeFormat(locale, { month: style, year: "numeric", timeZone: "UTC" }).format(date)
}

export function useVgcSmogon(): VgcSource {
  const t = useTranslations("admin.vgc")
  const tCrud = useTranslations("admin.crud")
  const locale = useLocale()
  const { session } = useBoffSession()
  const token = session?.user?.accessToken ?? ""
  const [snapshots, setSnapshots] = useState<SmogonSnapshot[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  /** The month and cutoff being imported now. */
  const [importing, setImporting] = useState<{ format: string; month: string; cutoff: number } | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<SmogonSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [regulations, setRegulations] = useState<ChampionsRegulation[]>([])
  const [panelOpen, setPanelOpen] = useState(false)
  const [formatFilter, setFormatFilter] = useState("")
  const [monthFilter, setMonthFilter] = useState("")

  const [format, setFormat] = useState("")
  const [month, setMonth] = useState(lastWholeMonth)
  const [cutoffs, setCutoffs] = useState<number[]>([1760])

  const formatName = (formatId: string) => regulations.find((r) => r.formatId === formatId)?.name ?? formatId
  const cutoffLabel = (cutoff: number) => (cutoff === 0 ? t("smogon.cutoffAll") : String(cutoff))
  const nameOf = (s: SmogonSnapshot) =>
    t("smogon.snapshotName", {
      format: formatName(s.formatId),
      month: monthLabel(s.month, locale, "long"),
      cutoff: s.cutoff,
    })

  const loadSnapshots = () => {
    setLoading(true)
    orThrow(VgcMetaService.getAvailableSnapshots())
      .then((data) => setSnapshots(data ?? []))
      .catch(() => setError(t("smogon.loadErr")))
      .finally(() => {
        setLoading(false)
        setLoaded(true)
      })
  }

  const loadRegulations = () => {
    VgcMetaService.getRegulations()
      .then((res) => {
        const regs = res.data ?? []
        setRegulations(regs)
        if (!format && regs.length > 0) setFormat(regs[0].formatId)
      })
      .catch(() => setError(t("smogon.loadRegErr")))
  }

  useEffect(() => {
    loadSnapshots()
    loadRegulations()
  }, [])

  useEffect(() => {
    const onRegulationsUpdated = () => loadRegulations()
    window.addEventListener("vgc-regulations-updated", onRegulationsUpdated)
    return () => window.removeEventListener("vgc-regulations-updated", onRegulationsUpdated)
  }, [])

  /** One request per cutoff. One that fails does not stop the rest. */
  const runImport = async (formatId: string, monthId: string, wanted: number[]): Promise<boolean> => {
    setError(null)
    if (!token) {
      setError(t("invalidSession"))
      return false
    }
    if (!formatId) {
      setError(t("smogon.noFormat"))
      return false
    }
    const failed: number[] = []
    let count = 0
    for (const cutoff of wanted) {
      setImporting({ format: formatId, month: monthId, cutoff })
      try {
        // orThrow: the http helpers resolve a failed envelope instead of throwing,
        // so without it a rejected import would count as done.
        const data = await orThrow(VgcMetaService.fetchSmogonSnapshot(formatId, monthId, cutoff, token))
        count += data?.count ?? 0
      } catch {
        failed.push(cutoff)
      }
    }
    setImporting(null)
    const done = wanted.length - failed.length
    if (done > 0) {
      toast.success(done === 1 ? t("smogon.importOk", { count }) : t("smogon.importOkMany", { count: done }))
      loadSnapshots()
    }
    if (failed.length > 0) {
      const msg = t("smogon.importErr", { cutoffs: failed.map(cutoffLabel).join(", ") })
      setError(msg)
      toast.error(msg)
    }
    return failed.length === 0
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeletingId(deleteTarget.id)
    setError(null)
    if (!token) {
      setError(t("invalidSession"))
      setDeletingId(null)
      return
    }
    try {
      await orThrow(VgcMetaService.deleteSmogonSnapshot(deleteTarget.formatId, deleteTarget.month, deleteTarget.cutoff, token))
      toast.success(t("smogon.deleteOk", { name: nameOf(deleteTarget) }))
      loadSnapshots()
    } catch {
      const msg = t("smogon.deleteErr")
      setError(msg)
      toast.error(msg)
    } finally {
      setDeletingId(null)
      setDeleteTarget(null)
    }
  }

  const isImporting = (s: SmogonSnapshot) =>
    importing?.format === s.formatId && importing.month === s.month && importing.cutoff === s.cutoff
  const again = (s: SmogonSnapshot) => void runImport(s.formatId, s.month, [s.cutoff])

  const formats = [...new Set(snapshots.map((s) => s.formatId))]
  const months = [...new Set(snapshots.map((s) => s.month))].sort().reverse()
  const shown = snapshots.filter(
    (s) => (!formatFilter || s.formatId === formatFilter) && (!monthFilter || s.month === monthFilter),
  )
  const replaced = snapshots.filter((s) => s.formatId === format && s.month === month && cutoffs.includes(s.cutoff))
  const alert = error && (
    <Banner tone="bad" className="mb-4">
      {error}
    </Banner>
  )

  return {
    count: loaded ? snapshots.length : undefined,
    meta: months[0] && <span>{t("smogon.lastMonth", { month: monthLabel(months[0], locale, "long") })}</span>,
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
        {t("smogon.importTitle")}
      </Button>
    ),
    side: (
      <AvSidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={t("smogon.importTitle")}
        description={t("smogon.intro")}
      >
        <form
          noValidate
          className={AV_FORM}
          onSubmit={async (e) => {
            e.preventDefault()
            if (await runImport(format, month, cutoffs)) setPanelOpen(false)
          }}
        >
          <Select
            label={t("smogon.format")}
            hint={regulations.length === 0 ? t("smogon.noFormat") : undefined}
            value={format}
            options={regulations.map((r) => ({ value: r.formatId, label: r.name }))}
            onChange={setFormat}
          />
          <Field label={t("smogon.month")}>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} placeholder="2026-03" pattern="\d{4}-\d{2}" />
          </Field>
          <fieldset className="m-0 border-0 p-0">
            <legend className={cn(CAPTION_11, "mb-2.5 p-0 text-txt-muted")}>{t("smogon.cutoff")}</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {CUTOFF_OPTIONS.map((c) => (
                <Checkbox
                  key={c}
                  label={cutoffLabel(c)}
                  checked={cutoffs.includes(c)}
                  onChange={(on) => setCutoffs((prev) => (on ? [...prev, c].sort((a, b) => a - b) : prev.filter((x) => x !== c)))}
                />
              ))}
            </div>
            <p className="m-0 mt-2.5 font-body text-13 leading-normal text-txt-muted">{t("smogon.cutoffHint")}</p>
          </fieldset>
          {replaced.length > 0 && (
            <p className="m-0 flex gap-2.5 font-body text-13 leading-normal text-txt-muted">
              <Icon name="info" size={16} aria-hidden className="mt-0.5 shrink-0 text-info" />
              {t("smogon.replaces", { count: replaced.length })}
            </p>
          )}
          {alert}
          <AvFormActions
            submitLabel={importing ? t("smogon.importing") : t("smogon.import")}
            submitting={importing !== null}
            disabled={!format || !month || cutoffs.length === 0}
            onCancel={() => setPanelOpen(false)}
          />
        </form>
      </AvSidePanel>
    ),
    body: (
      <>
        {!panelOpen && alert}
        {snapshots.length > 0 && (
          <AvToolbar>
            <Select
              label={t("smogon.format")}
              labelPosition="inside"
              value={formatFilter}
              onChange={setFormatFilter}
              options={[{ value: "", label: t("all") }, ...formats.map((f) => ({ value: f, label: formatName(f) }))]}
              className="w-auto max-w-full"
            />
            <Select
              label={t("smogon.colMonth")}
              labelPosition="inside"
              value={monthFilter}
              onChange={setMonthFilter}
              options={[{ value: "", label: t("all") }, ...months.map((m) => ({ value: m, label: monthLabel(m, locale, "short") }))]}
              className="w-auto max-w-full"
            />
          </AvToolbar>
        )}
        {snapshots.length === 0 ? (
          loading || !loaded ? (
            <LoadingState size="panel" title={t("loading")} />
          ) : error ? null : (
            <Empty size="panel" icon="chart" title={t("smogon.empty")} description={t("smogon.emptyLead")} />
          )
        ) : shown.length === 0 ? (
          <Empty size="panel" icon="search" title={t("noMatch")}>
            <Button
              variant="ghost"
              onClick={() => {
                setFormatFilter("")
                setMonthFilter("")
              }}
            >
              {t("clearFilters")}
            </Button>
          </Empty>
        ) : (
          <Table
            dense
            foldBelow="lg"
            columns={[
              { label: t("smogon.colFormat"), key: "format", width: "36%", className: "max-w-0", fold: "title" },
              { label: t("smogon.colMonth"), key: "month", className: "whitespace-nowrap", fold: "meta" },
              { label: t("smogon.colCutoff"), key: "cutoff", align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
              { label: t("smogon.colPkm"), key: "pkm", align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
              { label: t("smogon.colImported"), key: "imported", className: "whitespace-nowrap", fold: "meta" },
              { label: tCrud("actions"), key: "actions", srOnly: true, align: "right", fold: "value" },
            ]}
            rows={shown.map((s) => ({
              id: String(s.id),
              format: <AvCell title={formatName(s.formatId)} sub={formatName(s.formatId) === s.formatId ? undefined : s.formatId} />,
              month: monthLabel(s.month, locale, "short"),
              cutoff: cutoffLabel(s.cutoff),
              pkm: s.pokemonCount > 0 ? s.pokemonCount : <StatusTag tone="warn">{t("smogon.noData")}</StatusTag>,
              imported: isImporting(s) ? (
                <StatusTag tone="accent" icon="refresh">{t("smogon.importing")}</StatusTag>
              ) : (
                <span title={formatAdminDate(s.fetchedAt, { time: true })}>{formatAdminDate(s.fetchedAt)}</span>
              ),
              actions: (
                <AvRowActions>
                  <span className="flex gap-0.5 max-lg:hidden">
                    <AvAction
                      name="refresh"
                      aria-label={t("smogon.again")}
                      disabled={importing !== null}
                      className={cn(isImporting(s) && "[&_svg]:animate-spin motion-reduce:[&_svg]:animate-none")}
                      onClick={() => again(s)}
                    />
                    <AvAction
                      name="trash"
                      aria-label={tCrud("deleteAction")}
                      disabled={deletingId === s.id}
                      onClick={() => setDeleteTarget(s)}
                    />
                  </span>
                  <span className="lg:hidden">
                    <AvMoreMenu
                      items={[
                        { label: t("smogon.again"), icon: "refresh", disabled: importing !== null, onSelect: () => again(s) },
                        { label: tCrud("deleteAction"), icon: "trash", danger: true, disabled: deletingId === s.id, onSelect: () => setDeleteTarget(s) },
                      ]}
                    />
                  </span>
                </AvRowActions>
              ),
            }))}
            rowKey={(r) => String(r.id)}
          />
        )}

        <ConfirmDialog
          open={deleteTarget !== null}
          title={t("smogon.deleteTitle")}
          body={deleteTarget && t("smogon.deleteBody", { name: nameOf(deleteTarget) })}
          tone="bad"
          busy={deletingId !== null}
          onConfirm={() => void handleDelete()}
          onClose={() => setDeleteTarget(null)}
          confirmLabel={tCrud("deleteAction")}
        />
      </>
    ),
  }
}
