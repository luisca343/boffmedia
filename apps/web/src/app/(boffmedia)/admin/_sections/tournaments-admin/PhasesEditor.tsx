"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, ConfirmDialog, Field, Input, Select, StatusTag, toast } from "@boffmedia/ui"
import {
  TournamentsService,
  type TnMatchApi,
  type TnPhaseApi,
  type TnPhaseInput,
  type TnPhaseFormat,
  type TnAdvanceType,
  type TournamentDetailApi,
} from "@/services/api/boffmedia/tournamentsService"
import { AV_FORM, AvFormActions, AvSidePanel } from "../../_components/ui/av-frame"
import { AvAction } from "../../_components/ui/av-kit"
import { PHASE_TAG, UNKNOWN_TAG } from "../../_components/ui/av-status"
import { ADVANCE_TYPE_OPTIONS, PHASE_FORMATS } from "./constants"
import { Group, Row, useAdvanceText } from "./parts"

/** The phase plan of a tournament that does not exist yet, inside its form. */
export function PhasesEditor({
  phases,
  onChange,
}: {
  phases: TnPhaseInput[]
  onChange: (p: TnPhaseInput[]) => void
}) {
  const t = useTranslations("tournaments")
  const update = (i: number, patch: Partial<TnPhaseInput>) =>
    onChange(phases.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  const add = () => onChange([...phases, { name: t("phaseN", { n: phases.length + 1 }), format: "swiss" }])
  const remove = (i: number) => onChange(phases.filter((_, j) => j !== i))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= phases.length) return
    const next = [...phases]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <Group title={t("phases")} hint={phases.length === 0 ? t("noPhases") : undefined} className="mt-2">
      {phases.map((p, i) => {
        const isLast = i === phases.length - 1
        return (
          <div key={i} className="grid gap-3 border-b border-solid border-line pb-4 pt-2">
            <div className="flex items-center gap-0.5">
              <span className="flex-1 font-body text-14 font-semibold text-txt">
                {t("phaseN", { n: i + 1 })}
              </span>
              <AvAction
                name="arrowUp"
                aria-label={t("moveUp")}
                onClick={() => move(i, -1)}
                disabled={i === 0}
              />
              <AvAction
                name="arrowDown"
                aria-label={t("moveDown")}
                onClick={() => move(i, 1)}
                disabled={isLast}
              />
              <AvAction
                name="trash"
                aria-label={t("removePhase", { name: p.name })}
                onClick={() => remove(i)}
              />
            </div>
            <Field label={t("name")}>
              <Input value={p.name} onChange={(e) => update(i, { name: e.target.value })} />
            </Field>
            <PhaseFields p={p} isFirst={i === 0} isLast={isLast} upd={(patch) => update(i, patch)} />
          </div>
        )
      })}
      {phases.length > 0 && (
        <p className="pt-3 font-body text-13 leading-snug text-txt-muted">
          {t("phaseLastHint", { format: t(`formatLabel.${phases[phases.length - 1].format}`) })}
        </p>
      )}
      <div className="flex flex-wrap gap-2 py-3">
        <Button size="sm" icon="plus" onClick={add}>
          {t("addPhase")}
        </Button>
      </div>
    </Group>
  )
}

/** The phases of a tournament that exists: only one still to start can change. */
export function PhasesManager({
  detail,
  editingId,
  onEdit,
  onChange,
}: {
  detail: TournamentDetailApi
  editingId: number | null
  onEdit: (phase: TnPhaseApi) => void
  onChange: () => void
}) {
  const t = useTranslations("tournaments")
  const advanceText = useAdvanceText()
  const phases = (detail.phases ?? []).filter((p) => p.id > 0)
  const [toDelete, setToDelete] = useState<TnPhaseApi | null>(null)
  const canAppend = detail.status !== "completed" && detail.status !== "cancelled"

  if (phases.length === 0) return null

  const append = async () => {
    const r = await TournamentsService.addPhase(detail.id, {
      name: t("phaseN", { n: phases.length + 1 }),
      format: "swiss",
    })
    if (r.error) toast.error(r.error)
    else {
      toast.success(t("phaseAdded"))
      onChange()
    }
  }
  const removePhase = async () => {
    if (!toDelete) return
    const r = await TournamentsService.removePhase(detail.id, toDelete.id)
    setToDelete(null)
    if (r.error) toast.error(r.error)
    else {
      toast(t("phaseDeleted"))
      onChange()
    }
  }

  const summary = (p: TnPhaseApi) =>
    [
      t(`formatLabel.${p.format}`),
      p.rounds ? t("roundsN", { count: p.rounds }) : null,
      p.entrantCount > 0 ? t("entrantsN", { count: p.entrantCount }) : null,
      p.qualifiedCount != null ? t("qualifiedN", { count: p.qualifiedCount }) : null,
      p.advance ? advanceText(p.advance, p.format === "groups") : null,
    ]
      .filter(Boolean)
      .join(" · ")

  return (
    <Group
      title={t("phases")}
      aside={
        !detail.vgcDays &&
        canAppend && (
          <Button size="sm" icon="plus" onClick={append}>
            {t("addPhase")}
          </Button>
        )
      }
    >
      {phases.map((p) => (
        <Row key={p.id} title={`${p.order}. ${p.name}`} sub={summary(p)}>
          <StatusTag {...(PHASE_TAG[p.status] ?? UNKNOWN_TAG)}>{t(`phaseStatus.${p.status}`)}</StatusTag>
          {!detail.vgcDays && p.status === "pending" && (
            <span className="flex gap-0.5">
              <AvAction
                name="edit"
                aria-label={t("editPhase", { name: p.name })}
                aria-pressed={editingId === p.id}
                onClick={() => onEdit(p)}
              />
              <AvAction
                name="trash"
                aria-label={t("removePhase", { name: p.name })}
                onClick={() => setToDelete(p)}
              />
            </span>
          )}
        </Row>
      ))}
      <ConfirmDialog
        open={toDelete != null}
        tone="bad"
        title={toDelete ? t("phaseConfirmDelete", { name: toDelete.name }) : ""}
        body={t("phaseConfirmDeleteLead")}
        confirmLabel={t("delete")}
        onConfirm={removePhase}
        onClose={() => setToDelete(null)}
      />
    </Group>
  )
}

/** Edits a phase that has not started, beside the settings it belongs to. */
export function PhasePanel({
  detail,
  phase,
  onClose,
  onChange,
}: {
  detail: TournamentDetailApi
  phase: TnPhaseApi
  onClose: () => void
  onChange: () => void
}) {
  const t = useTranslations("tournaments")
  const isLast = phase.order === Math.max(...detail.phases.map((p) => p.order))
  const [draft, setDraft] = useState<TnPhaseInput>({
    name: phase.name,
    format: phase.format,
    rounds: phase.rounds ?? undefined,
    finalsBestOf: phase.finalsBestOf ?? undefined,
    groupCount: phase.groupCount ?? undefined,
    thirdPlace: phase.thirdPlace,
    carryStandings: phase.carryStandings,
    advanceType: phase.advance?.type,
    advanceCount: phase.advance?.count ?? undefined,
    advanceMaxLosses: phase.advance?.maxLosses ?? undefined,
  })
  const [busy, setBusy] = useState(false)
  const upd = (patch: Partial<TnPhaseInput>) => setDraft((d) => ({ ...d, ...patch }))

  const save = async () => {
    setBusy(true)
    const r = await TournamentsService.updatePhase(detail.id, phase.id, draft)
    setBusy(false)
    if (r.error) toast.error(r.error)
    else {
      toast.success(t("phaseUpdated"))
      onChange()
    }
  }

  return (
    <AvSidePanel open onClose={onClose} title={phase.name}>
      <form
        className={AV_FORM}
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Field label={t("name")}>
          <Input value={draft.name} onChange={(e) => upd({ name: e.target.value })} />
        </Field>
        <PhaseFields p={draft} isFirst={phase.order === 1} isLast={isLast} upd={upd} />
        <AvFormActions submitLabel={t("saveChanges")} submitting={busy} onCancel={onClose} />
      </form>
    </AvSidePanel>
  )
}

function PhaseFields({
  p,
  isFirst,
  isLast,
  upd,
}: {
  p: TnPhaseInput
  isFirst: boolean
  isLast: boolean
  upd: (patch: Partial<TnPhaseInput>) => void
}) {
  const t = useTranslations("tournaments")
  const advType = p.advanceType ?? "record"
  const isGroups = p.format === "groups"
  return (
    <div className="grid gap-3">
      <Field label={t("format")}>
        <Select
          value={p.format}
          options={PHASE_FORMATS.map((f) => ({ value: f, label: t(`formatLabel.${f}`) }))}
          onChange={(v) => {
            const format = v as TnPhaseFormat
            upd(
              format === "groups"
                ? { format, carryStandings: false, advanceType: "top_n", advanceCount: p.advanceCount ?? 2 }
                : { format },
            )
          }}
        />
      </Field>
      {p.format === "swiss" && (
        <Field label={t("phaseRounds")}>
          <Input
            type="number"
            min={1}
            value={p.rounds ?? ""}
            onChange={(e) =>
              upd({ rounds: e.target.value === "" ? undefined : Math.max(1, +e.target.value) })
            }
          />
        </Field>
      )}
      {isGroups && (
        <Field label={t("phaseGroups")}>
          <Input
            type="number"
            min={1}
            value={p.groupCount ?? 2}
            onChange={(e) => upd({ groupCount: Math.max(1, +e.target.value || 1) })}
          />
        </Field>
      )}
      {(p.format === "single" || p.format === "double") && (
        <Field label={t("phaseFinalsBo")}>
          <Input
            type="number"
            min={1}
            value={p.finalsBestOf ?? ""}
            onChange={(e) =>
              upd({ finalsBestOf: e.target.value === "" ? undefined : Math.max(1, +e.target.value) })
            }
          />
        </Field>
      )}
      {p.format === "single" && (
        <Field label={t("phaseThirdPlace")}>
          <Select
            value={p.thirdPlace ? "yes" : "no"}
            options={[
              { value: "no", label: t("phaseNo") },
              { value: "yes", label: t("phaseYes") },
            ]}
            onChange={(v) => upd({ thirdPlace: v === "yes" })}
          />
        </Field>
      )}
      {!isFirst && !isGroups && (
        <Field label={t("phaseCarry")}>
          <Select
            value={p.carryStandings ? "yes" : "no"}
            options={[
              { value: "no", label: t("phaseCarryRestart") },
              { value: "yes", label: t("phaseCarryDrag") },
            ]}
            onChange={(v) => upd({ carryStandings: v === "yes" })}
          />
        </Field>
      )}
      <Field label={t("phaseTiebreak")}>
        <Select
          value={p.tiebreakProfile ?? "points"}
          options={[
            { value: "points", label: t("phaseTiebreakPoints") },
            { value: "resistance", label: t("phaseTiebreakResistance") },
          ]}
          onChange={(v) => upd({ tiebreakProfile: v as "points" | "resistance" })}
        />
      </Field>
      {!isLast &&
        (isGroups ? (
          <Field label={t("advancePerGroup")}>
            <Input
              type="number"
              min={1}
              value={p.advanceCount ?? 2}
              onChange={(e) => upd({ advanceCount: Math.max(1, +e.target.value || 1), advanceType: "top_n" })}
            />
          </Field>
        ) : (
          <>
            <Field label={t("phaseAdvance")}>
              <Select
                value={advType}
                options={ADVANCE_TYPE_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
                onChange={(v) => upd({ advanceType: v as TnAdvanceType })}
              />
            </Field>
            {["top_n", "top_or_record", "min_points", "asymmetric"].includes(advType) && (
              <Field label={t(advType === "min_points" ? "constants.minPoints" : "phaseTopN")}>
                <Input
                  type="number"
                  min={1}
                  value={p.advanceCount ?? 8}
                  onChange={(e) => upd({ advanceCount: Math.max(1, +e.target.value) })}
                />
              </Field>
            )}
            {(advType === "record" || advType === "top_or_record") && (
              <Field label={t("phaseMaxLosses")}>
                <Input
                  type="number"
                  min={0}
                  value={p.advanceMaxLosses ?? 2}
                  onChange={(e) => upd({ advanceMaxLosses: Math.max(0, +e.target.value) })}
                />
              </Field>
            )}
            {advType === "top_or_record" && (
              <p className="font-body text-13 leading-snug text-txt-muted">
                {t.rich("phaseAdvanceHint", { b: (chunks) => <b className="text-txt">{chunks}</b> })}
              </p>
            )}
          </>
        ))}
    </div>
  )
}

export function RoundScheduler({
  tid,
  items,
  onScheduled,
}: {
  tid: number
  items: TnMatchApi[]
  onScheduled: () => void
}) {
  const t = useTranslations("tournaments")
  const existing = items.find((m) => m.scheduledAt)?.scheduledAt ?? null
  const toLocal = (iso: string | null) => {
    if (!iso) return ""
    const d = new Date(iso)
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
    return d.toISOString().slice(0, 16)
  }
  const [value, setValue] = useState(toLocal(existing))
  const [busy, setBusy] = useState(false)

  const apply = async () => {
    setBusy(true)
    const iso = value ? new Date(value).toISOString() : null
    const r = await TournamentsService.schedule(
      tid,
      items.map((m) => m.id),
      iso,
    )
    setBusy(false)
    if (r.error) toast.error(r.error)
    else {
      toast.success(iso ? t("roundScheduled") : t("scheduleCleared"))
      onScheduled()
    }
  }

  return (
    <span className="flex items-center gap-1.5">
      <Input
        size="sm"
        type="datetime-local"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-[12.5rem]"
        aria-label={t("roundScheduler")}
        title={t("roundScheduler")}
      />
      <Button size="sm" loading={busy} disabled={!value && !existing} onClick={apply}>
        {!value && existing ? t("clearSchedule") : t("schedule")}
      </Button>
    </span>
  )
}
