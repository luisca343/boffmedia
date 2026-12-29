"use client"

import { useGetGames } from "@/hooks/events/useGetGames"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { Checkbox, Field, Input, Select, toast } from "@boffmedia/ui"
import { AV_FORM, AvFormActions } from "../../_components/ui/av-frame"
import {
  TournamentsService,
  type TnFormat,
  type TnKind,
  type TnPhaseInput,
  type TnTeamsheetVisibility,
} from "@/services/api/boffmedia/tournamentsService"
import { FORMATS, KINDS } from "./constants"
import { PhasesEditor } from "./PhasesEditor"

/** The blank tournament, inside the list's side panel. It unmounts on close, which clears it. */
export function CreateForm({
  onDirty,
  onCancel,
  onCreated,
}: {
  onDirty: () => void
  onCancel: () => void
  onCreated: (slug: string) => void
}) {
  const t = useTranslations("tournaments")
  const { games } = useGetGames()
  const [gameId, setGameId] = useState<number | null>(null)
  const [name, setName] = useState("")
  const [format, setFormat] = useState<TnFormat>("single")
  const [kind, setKind] = useState<TnKind>("solo")
  const [bestOf, setBestOf] = useState(1)
  const [metric, setMetric] = useState<"score" | "time">("score")
  const [unit, setUnit] = useState("pts")
  const [groupCount, setGroupCount] = useState(2)
  const [advanceCount, setAdvanceCount] = useState(2)
  const [maxParticipants, setMaxParticipants] = useState<number | "">("")
  const [teamsheetRequired, setTeamsheetRequired] = useState(false)
  const [teamsheetVisibility, setTeamsheetVisibility] = useState<TnTeamsheetVisibility>("private")
  const [phases, setPhases] = useState<TnPhaseInput[]>([])
  const [busy, setBusy] = useState(false)

  const headlineFormat = phases.at(-1)?.format ?? format
  const create = async () => {
    if (!name.trim()) return toast.error(t("nameRequired"))
    setBusy(true)
    const body: Record<string, unknown> = {
      name: name.trim(),
      gameId,
      format: headlineFormat,
      competitorKind: kind,
      bestOf,
      registrationOpen: true,
      teamsheetRequired,
      teamsheetVisibility,
    }
    if (headlineFormat === "leaderboard") { body.metric = metric; body.unit = unit }
    if (headlineFormat === "groups") { body.groupCount = groupCount; body.advanceCount = advanceCount }
    if (maxParticipants !== "") body.maxParticipants = maxParticipants
    if (phases.length > 0) body.phases = phases
    const r = await TournamentsService.create(body)
    setBusy(false)
    if (r.error || !r.data) return toast.error(r.error ?? t("nameRequired"))
    toast.success(t("tournamentCreated"))
    onCreated(r.data.slug)
  }

  return (
    <form className={AV_FORM} onChange={onDirty} onSubmit={(e) => { e.preventDefault(); void create() }}>
      <Field label={t("name")}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Copa Boffmedia" />
      </Field>
      <Field label={t("factGame")}>
        <Select value={gameId == null ? "" : String(gameId)} options={[{ value: "", label: t("noGame") }, ...games.map(g => ({ value: String(g.id), label: g.title }))]} onChange={v => { setGameId(v ? Number(v) : null); onDirty() }} />
      </Field>
      {phases.length === 0 && <Field label={t("format")}>
        <Select value={format} options={FORMATS.map((f) => ({ value: f, label: t(`formatLabel.${f}`) }))} onChange={(v) => setFormat(v as TnFormat)} />
      </Field>}
      {headlineFormat === "leaderboard" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("metric")}>
            <Select
              value={metric}
              options={[{ value: "score", label: t("metricScore") }, { value: "time", label: t("metricTime") }]}
              onChange={(v) => setMetric(v as "score" | "time")}
            />
          </Field>
          <Field label={t("unit")}>
            <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pts" />
          </Field>
        </div>
      )}
      {headlineFormat === "groups" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("groupCount")}>
            <Input type="number" min={1} value={groupCount} onChange={(e) => setGroupCount(Math.max(1, +e.target.value || 1))} />
          </Field>
          <Field label={t("advancePerGroup")}>
            <Input type="number" min={1} value={advanceCount} onChange={(e) => setAdvanceCount(Math.max(1, +e.target.value || 1))} />
          </Field>
        </div>
      )}
      <Field label={t("competitorType")}>
        <Select value={kind} options={KINDS.map((k) => ({ value: k, label: t(`kindLabel.${k}`) }))} onChange={(v) => setKind(v as TnKind)} />
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label={t("bestOf")}>
          <Input type="number" min={1} value={bestOf} onChange={(e) => setBestOf(Math.max(1, +e.target.value || 1))} />
        </Field>
        <Field label={t("maxParticipants")}>
          <Input type="number" min={2} placeholder={t("noLimit")} value={maxParticipants} onChange={(e) => setMaxParticipants(e.target.value === "" ? "" : Math.max(2, +e.target.value))} />
        </Field>
      </div>
      <Checkbox
        checked={teamsheetRequired}
        onChange={(v) => { setTeamsheetRequired(v); onDirty() }}
        label={t("teamsheetRequiredCheck")}
      />
      {teamsheetRequired && (
        <Field label={t("teamsheetVisibility")}>
          <Select
            value={teamsheetVisibility}
            options={[
              { value: "private", label: t("teamsheetVisPrivate") },
              { value: "participants", label: t("teamsheetVisParticipants") },
              { value: "public", label: t("teamsheetVisPublic") },
            ]}
            onChange={(v) => setTeamsheetVisibility(v as TnTeamsheetVisibility)}
          />
        </Field>
      )}

      <PhasesEditor onPreset={() => {
        setKind("solo")
        setFormat("single")
        setBestOf(3)
        setTeamsheetRequired(true)
        const pokemon = games.filter(g => /pok[eé]mon/i.test(g.title))
        if (pokemon.length === 1) setGameId(pokemon[0].id)
        onDirty()
      }} phases={phases} onChange={(next) => { setPhases(next); onDirty() }} />

      <AvFormActions submitLabel={t("createTournament")} submitting={busy} onCancel={onCancel} />
    </form>
  )
}
