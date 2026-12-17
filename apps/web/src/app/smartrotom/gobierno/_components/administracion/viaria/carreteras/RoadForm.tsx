"use client"

import { useState, type FormEvent } from "react"
import { useTranslations } from "next-intl"
import { Button, SelectField, TextField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { ROAD_CATEGORIES, ROAD_CODE_MAX, ROAD_NAME_MAX, ROAD_OWNERS, ROAD_SPEED_MAX, ROAD_SPEED_MIN, hasRoadErrors, validateRoadDraft, type RoadDraft } from "@/app/smartrotom/gobierno/_utils/viaria/roads"
import type { Road } from "@/app/smartrotom/gobierno/_types/viaria"

export interface RoadFormProps {
  initial: RoadDraft
  /** Every road of the network, to check the code is unique. */
  roads: readonly Road[]
  /** The road being edited, or null for a new one. */
  editingId: string | null
  busy?: boolean
  serverError?: string | null
  onSubmit: (draft: RoadDraft) => void
  onCancel: () => void
}

/**
 * Creates or edits a road. The code is normalised and must be unique; the name is required; the requested
 * speed is optional. Errors show after the first attempt to save, never while the form is still blank.
 */
export function RoadForm({ initial, roads, editingId, busy, serverError, onSubmit, onCancel }: RoadFormProps) {
  const t = useTranslations("boletin.viaria.carreteras")
  const tc = useTranslations("boletin.viaria.category")
  const to = useTranslations("boletin.viaria.owner")
  const [draft, setDraft] = useState<RoadDraft>(initial)
  const [tried, setTried] = useState(false)
  const errors = validateRoadDraft(draft, roads, editingId)
  const invalid = hasRoadErrors(errors)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (invalid || busy) return
    onSubmit(draft)
  }
  const show = (key: keyof typeof errors): string | null => {
    const code = errors[key]
    if (!tried || !code) return null
    if (key === "code") return t(`errors.code.${code}`)
    if (key === "name") return t(`errors.name.${code}`)
    return t("errors.speed")
  }

  return (
    <form onSubmit={submit} noValidate aria-label={editingId ? t("editRoad") : t("newRoad")} className="flex flex-col gap-4">
      <h2 className="h2" style={{ margin: 0 }}>
        {editingId ? t("editRoad") : t("newRoad")}
      </h2>
      <TextField label={t("code")} value={draft.code} maxLength={ROAD_CODE_MAX} onChange={(code) => setDraft({ ...draft, code })} hint={t("codeHint", { max: ROAD_CODE_MAX })} error={show("code")} />
      <TextField label={t("name")} value={draft.name} maxLength={ROAD_NAME_MAX} onChange={(name) => setDraft({ ...draft, name })} hint={t("nameHint", { max: ROAD_NAME_MAX })} error={show("name")} />
      <SelectField label={t("category")} value={draft.category} onChange={(v) => setDraft({ ...draft, category: v as RoadDraft["category"] })} options={ROAD_CATEGORIES.map((c) => ({ value: c, label: tc(c) }))} />
      <SelectField label={t("owner")} value={draft.owner} onChange={(v) => setDraft({ ...draft, owner: v as RoadDraft["owner"] })} options={ROAD_OWNERS.map((o) => ({ value: o, label: to(o) }))} hint={t("ownerNote")} />
      <TextField label={t("speed")} value={draft.speed} onChange={(speed) => setDraft({ ...draft, speed })} hint={t("speedHint", { min: ROAD_SPEED_MIN, max: ROAD_SPEED_MAX })} error={show("speed")} />
      {serverError && <Why icon="warn">{serverError}</Why>}
      <div className="hstack" style={{ gap: 8, justifyContent: "flex-end" }}>
        <Button onClick={onCancel}>{t("cancel")}</Button>
        <Button tone="civ" type="submit" loading={busy} aria-disabled={tried && invalid ? true : undefined}>
          {t("save")}
        </Button>
      </div>
      {tried && invalid && <p role="alert" className="mut" style={{ margin: 0 }}>{t("fixFields")}</p>}
    </form>
  )
}

