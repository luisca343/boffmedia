"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Dialog, IconButton, SelectField, TextField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Asset, SignDirection } from "@/app/smartrotom/gobierno/_types/viaria"
import { SIGN_DIRECTION_ORDER, SIGN_NAME_MAX, SIGN_ROWS_MAX, validateSignDraft, hasSignErrors, type SignDraft, type SignDraftErrors, type SignStage } from "@/app/smartrotom/gobierno/_utils/viaria/signs"


export interface SignEditorProps {
  draft: SignDraft
  onChange: (draft: SignDraft) => void
  /** Items that point at this sign. Shown before withdrawal. */
  linked: readonly Asset[]
  stages: readonly SignStage[]
  origin: "manual" | "roads"
  /** Returns a message when the save is refused, null when it was saved. */
  onSave?: (draft: SignDraft) => string | null
  onWithdraw?: (signId: string) => string | null
  onCopyLink?: (signId: string) => void
  onOpenAsset?: (assetId: string) => void
  isNew: boolean
}

/**
 * The editor of one sign: name, road, one to four destinations with distance and direction, the publication
 * state and the withdrawal. Withdrawing lists the items that point at the sign and asks first.
 */
export function SignEditor({ draft, onChange, linked, stages, origin, onSave, onWithdraw, onCopyLink, onOpenAsset, isNew }: SignEditorProps) {
  const t = useTranslations("boletin.viaria.carteles")
  const td = useTranslations("boletin.viaria.carteles.dirs")
  const tk = useTranslations("boletin.viaria.inventario.kind")
  const te = useTranslations("boletin.viaria.carteles.errors")
  const ts = useTranslations("boletin.viaria.carteles.stages")
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const errors: SignDraftErrors = validateSignDraft(draft)
  const invalid = hasSignErrors(errors)
  const dirOptions = SIGN_DIRECTION_ORDER.map((d) => ({ value: d, label: td(d) }))

  const setRow = (i: number, patch: Partial<SignDraft["rows"][number]>) => onChange({ ...draft, rows: draft.rows.map((r, k) => (k === i ? { ...r, ...patch } : r)) })
  const rowError = (i: number, field: "destination" | "distance") => {
    const code = errors.rows?.[i]?.[field]
    if (!tried || !code) return null
    return field === "destination" ? te("destRequired") : te("distInvalid")
  }

  return (
    <div className="flex min-h-full flex-col gap-4 p-6">
      <div>
        <p className="kick" style={{ margin: 0 }}>
          {isNew ? t("newKicker") : t("editKicker")}
        </p>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>
          {isNew ? t("newTitle") : draft.name || t("unnamed")}
        </h2>
      </div>
      <TextField label={t("signName")} value={draft.name} maxLength={SIGN_NAME_MAX} onChange={(name) => onChange({ ...draft, name })} error={tried ? (errors.name ? te(errors.name === "required" ? "nameRequired" : "nameLong") : null) : null} />
      <TextField label={t("roadName")} value={draft.roadCode} maxLength={10} onChange={(roadCode) => onChange({ ...draft, roadCode })} error={tried && errors.roadCode ? te("roadRequired") : null} />

      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <legend className="sub" style={{ marginBottom: 6 }}>
          {t("destinations", { count: draft.rows.length })}
        </legend>
        {draft.rows.map((row, i) => (
          <div key={i} className="grid items-end gap-2" style={{ gridTemplateColumns: "minmax(0,1.4fr) 84px minmax(0,1fr) auto" }}>
            <TextField label={t("destName")} value={row.destination} onChange={(destination) => setRow(i, { destination })} error={rowError(i, "destination")} />
            <TextField label={t("destDist")} value={row.distance} onChange={(distance) => setRow(i, { distance })} error={rowError(i, "distance")} />
            <SelectField label={t("destDir")} value={row.direction} onChange={(v) => setRow(i, { direction: v as SignDirection })} options={dirOptions} />
            <IconButton icon="close" label={t("removeRow")} onClick={() => onChange({ ...draft, rows: draft.rows.filter((_, k) => k !== i) })} disabled={draft.rows.length <= 1} />
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button size="sm" tone="qui" icon="plus" disabled={draft.rows.length >= SIGN_ROWS_MAX} onClick={() => onChange({ ...draft, rows: [...draft.rows, { destination: "", distance: "", direction: "straight" }] })}>
            {t("addRow")}
          </Button>
          <span className="mut" style={{ fontSize: 12 }}>{t("rowCount", { count: draft.rows.length, max: SIGN_ROWS_MAX })}</span>
        </div>
        {tried && errors.rowCount && <p role="alert" style={{ margin: 0, color: "var(--bad)" }}>{errors.rowCount === "min" ? te("rowsMin") : te("rowsMax")}</p>}
      </fieldset>

      <div className="flex flex-col gap-2" style={{ borderTop: "1px solid var(--h)", paddingTop: 12 }}>
        <p className="kick" style={{ margin: 0 }}>{t("publication")}</p>
        <p style={{ margin: 0, fontSize: 14 }}>{stages.map((s) => ts(s)).join(" · ")}</p>
        <p className="mut" style={{ margin: 0, fontSize: 12 }}>
          {t(origin === "roads" ? "originRoads" : "originManual")}
        </p>
        <p className="mut" style={{ margin: 0, fontSize: 12 }}>{t("liveNote")}</p>
        {linked.length > 0 && (
          <ul aria-label={t("linkedLabel")} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {linked.map((a) => (
              <li key={a.id}>
                {onOpenAsset ? (
                  <button type="button" className="line" style={{ padding: "6px 0", width: "100%", textAlign: "left" }} onClick={() => onOpenAsset(a.id)}>
                    {tk(a.kind)} · {a.id}
                  </button>
                ) : (
                  <span>
                    {tk(a.kind)} · {a.id}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <Why icon="warn">{error}</Why>}
      {tried && invalid && <p role="alert" className="mut" style={{ margin: 0 }}>{t("fixFields")}</p>}

      {!isNew && onCopyLink && draft.id && (
        <div>
          <Button size="sm" tone="qui" onClick={() => onCopyLink(draft.id as string)}>
            {t("copyLink")}
          </Button>
        </div>
      )}

      {/* The 84's action bar: it stays at the foot of the editor while the fields scroll above it. */}
      <div className="sticky flex gap-3" style={{ bottom: 0, marginTop: "auto", margin: "auto -24px -24px", padding: "14px 24px", background: "var(--p)", borderTop: "1px solid var(--h)" }}>
        {!isNew && onWithdraw && draft.id && (
          <Button tone="dan" onClick={() => setConfirming(true)}>
            {t("withdraw")}
          </Button>
        )}
        {onSave && (
          <div style={{ flex: 1 }}>
            <Button
              tone="pri"
              className="w-full"
              onClick={() => {
                setTried(true)
                if (invalid) return
                setError(onSave(draft))
              }}
            >
              {t("save")}
            </Button>
          </div>
        )}
      </div>

      {confirming && draft.id && onWithdraw && (
        <Dialog
          kicker={t("withdrawKicker")}
          title={t("withdrawTitle")}
          okLabel={t("withdrawOk")}
          okTone="dan"
          onOk={() => {
            const e = onWithdraw(draft.id as string)
            if (e) setError(e)
            else setConfirming(false)
          }}
          onClose={() => setConfirming(false)}
        >
          <p style={{ margin: "0 0 10px" }}>{t("withdrawNote")}</p>
          {linked.length > 0 ? <Why icon="warn">{t("withdrawLinked", { count: linked.length })}</Why> : <p className="mut">{t("withdrawFree")}</p>}
        </Dialog>
      )}
    </div>
  )
}
