"use client"

import { useCircuitAssignment } from "./CircuitFields"
import { RegulationField } from "./RegulationField"

import { useGetGames } from "@/hooks/events/useGetGames"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { Field, Input, Select, Button, Textarea, toast } from "@boffmedia/ui"
import { ImageUploadField } from "@/components/shared/media/ImageUploadField"
import { naiveToUtc, utcToNaive } from "@/lib/timezone-utils"
import {
  TournamentsService,
  type TnTeamsheetVisibility,
  type TournamentDetailApi,
} from "@/services/api/boffmedia/tournamentsService"
import { Group } from "./parts"

/**
 * The settings form, in fieldsets. One draft, one save: the four blocks are
 * groupings of the same form, not four forms.
 *
 * `registrationOpen` is deliberately not here. The window is flipped from the
 * overview, and a form that also carried it would quietly overwrite that
 * switch with whatever value it loaded with.
 */
export function EditPanel({
  detail,
  primary,
  onChange,
}: {
  detail: TournamentDetailApi
  /** False while the side panel holds the screen's main action. */
  primary: boolean
  onChange: () => void
}) {
  const t = useTranslations("tournaments")
  // Convert UTC timestamps to naive Madrid wall-clock time for editing.
  // This ensures the form shows times as they should appear in Madrid timezone.
  const { games } = useGetGames()
  const assignment = useCircuitAssignment(detail)
  const [gameId, setGameId] = useState<number | null>(detail.gameId)
  const [name, setName] = useState(detail.name)
  const [description, setDescription] = useState(detail.description ?? "")
  const [rules, setRules] = useState(detail.rules ?? "")
  const [prizes, setPrizes] = useState(detail.prizes ?? "")
  const [banner, setBanner] = useState(detail.banner ?? "")
  const [bestOf, setBestOf] = useState(detail.bestOf)
  const [autoVerify, setAutoVerify] = useState<number | "">(detail.autoVerifyMinutes ?? "")
  const [maxParticipants, setMaxParticipants] = useState<number | "">(detail.maxParticipants ?? "")
  const editable = ["draft", "registration"].includes(detail.status)
  const [regulation, setRegulation] = useState(detail.vgcRegulation ?? "")
  const [teamsheetRequired, setTeamsheetRequired] = useState(detail.teamsheetRequired)
  const [teamsheetVisibility, setTeamsheetVisibility] = useState<TnTeamsheetVisibility>(
    detail.teamsheetVisibility,
  )
  const [entryDeadline, setEntryDeadline] = useState(utcToNaive(detail.entryDeadline) || "")
  const [startDate, setStartDate] = useState(utcToNaive(detail.startDate) || "")
  const [endDate, setEndDate] = useState(utcToNaive(detail.endDate) || "")
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!name.trim()) return toast.error(t("nameRequired"))
    setBusy(true)
    // Convert naive wall-clock inputs (from datetime-local) to UTC.
    // Admins enter times in Europe/Madrid timezone; we must convert to UTC
    // before sending to the API to ensure correct storage regardless of server TZ.
    const r = await TournamentsService.update(detail.id, {
      name: name.trim(),
      gameId,
      ...assignment.body,
      description: description.trim() || null,
      rules: rules.trim() || null,
      prizes: prizes.trim() || null,
      banner: banner.trim() || null,
      bestOf,
      autoVerifyMinutes: autoVerify === "" ? null : autoVerify,
      maxParticipants: maxParticipants === "" ? null : maxParticipants,
      teamsheetRequired,
      ...(editable && (teamsheetRequired ? regulation : "") !== (detail.vgcRegulation ?? "")
        ? { vgcRegulation: teamsheetRequired ? regulation || null : null }
        : {}),
      teamsheetVisibility,
      entryDeadline: naiveToUtc(entryDeadline || null),
      startDate: naiveToUtc(startDate || null),
      endDate: naiveToUtc(endDate || null),
    })
    setBusy(false)
    if (r.error) toast.error(r.error)
    else {
      toast.success(t("tournamentUpdated"))
      onChange()
    }
  }

  return (
    <form
      className="grid gap-9 [&>section]:max-w-[60rem]"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <Group title={t("groupIdentity")}>
        <div className={FIELDS}>
          <Field label={t("name")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t("factGame")}>
            <Select
              disabled={!!detail.vgcDays}
              value={gameId == null ? "" : String(gameId)}
              options={[
                { value: "", label: t("noGame") },
                ...games.map((g) => ({ value: String(g.id), label: g.title })),
              ]}
              onChange={(v) => setGameId(v ? Number(v) : null)}
            />
          </Field>
          <ImageUploadField
            label={t("banner")}
            value={banner}
            onChange={setBanner}
            folder="tournaments"
            /* The tournament page renders the banner in a 3:1 box. */
            cropAspect={3}
          />
          <Field label={t("description")} className="md:col-span-2">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </Field>
        </div>
      </Group>

      <Group title={t("groupRules")}>
        <div className={FIELDS}>
          <Field label={t("bestOf")}>
            <Input
              disabled={!!detail.vgcDays}
              type="number"
              min={1}
              value={bestOf}
              onChange={(e) => setBestOf(Math.max(1, +e.target.value || 1))}
            />
          </Field>
          <Field label={t("autoVerify")} hint={t("autoVerifyHint")}>
            <Input
              type="number"
              min={1}
              value={autoVerify}
              onChange={(e) => setAutoVerify(e.target.value === "" ? "" : Math.max(1, +e.target.value))}
              placeholder="10"
            />
          </Field>
          <Field label={t("rules")}>
            <Textarea value={rules} onChange={(e) => setRules(e.target.value)} rows={4} />
          </Field>
          <Field label={t("prizes")}>
            <Textarea
              value={prizes}
              onChange={(e) => setPrizes(e.target.value)}
              rows={4}
              placeholder={t("prizesPlaceholder")}
            />
          </Field>
        </div>
      </Group>

      <Group title={t("groupEntry")}>
        <div className={FIELDS}>
          {detail.vgcDays ? assignment.fields : null}
          <Field label={t("maxParticipants")}>
            <Input
              type="number"
              min={2}
              placeholder={t("noLimit")}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(e.target.value === "" ? "" : Math.max(2, +e.target.value))}
            />
          </Field>
          <Field label={t("entryDeadline")} hint={t("entryDeadlineHint")}>
            <Input
              type="datetime-local"
              value={entryDeadline}
              onChange={(e) => setEntryDeadline(e.target.value)}
            />
          </Field>
          <Field label={t("teamsheetRequired")}>
            <Select
              disabled={!!detail.vgcDays}
              value={teamsheetRequired ? "yes" : "no"}
              options={[
                { value: "no", label: t("teamsheetOptional") },
                { value: "yes", label: t("teamsheetMandatory") },
              ]}
              onChange={(v) => setTeamsheetRequired(v === "yes")}
            />
          </Field>
          {(teamsheetRequired || (!editable && regulation)) && (
            <RegulationField value={regulation} onChange={setRegulation} locked={!editable} />
          )}
          <Field label={t("teamsheetVisibility")} hint={t("teamsheetVisibilityHint")}>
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
        </div>
      </Group>

      <Group title={t("groupDates")} hint={t("groupDatesHint")}>
        <div className={FIELDS}>
          <Field label={t("startDate")}>
            <Input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label={t("endDate")}>
            <Input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>
      </Group>

      {/* Stays in view however long the form is; it bleeds over the frame's padding. */}
      <div className="sticky bottom-0 z-section -mx-7 -mb-4 border-t border-solid border-line bg-panel px-7 py-3 max-md:-mx-4 max-md:px-4">
        <Button
          type="submit"
          variant={primary ? "pri" : "default"}
          icon="check"
          loading={busy}
          disabled={busy}
        >
          {t("saveChanges")}
        </Button>
      </div>
    </form>
  )
}

const FIELDS = "grid items-start gap-x-6 gap-y-4 pt-4 md:grid-cols-2"
