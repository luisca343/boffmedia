"use client"

import { useTranslations } from "next-intl"
import { Dialog, SelectField, TextField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Cause } from "@/app/smartrotom/gobierno/_types/viaria"
import { REASON_MAX } from "@/app/smartrotom/gobierno/_utils/viaria/restrictions"

export interface ClosureReviewProps {
  /** `close` adds a closure; `open` removes only this segment's chosen cause. */
  mode: "close" | "open"
  /** Title of the affected segment, e.g. «Tulipán – Villa Oeste». */
  title: string
  /** The two ends, in travel order. */
  ends: [string, string]
  /** Localized direction text, e.g. «Ambos sentidos». */
  directions: string
  /** Localized scope, e.g. «Tramo completo» or «Solo sentido A → B». */
  scope: string
  /** Network version the operator read. Shown so a stale review is visible before confirming. */
  version: number
  reason: string
  onReasonChange: (reason: string) => void
  /** Causes that stay on the segment after this change: a reopening with any of them still closes it. */
  remaining: readonly Cause[]
  /** True when a physical cut would keep the segment shut even if the closure is lifted. */
  cutRemains?: boolean
  /** Causes this reopening can lift when there are several: the operator names the one to remove. */
  choices?: readonly { value: string; label: string }[]
  choice?: string | null
  onChoiceChange?: (value: string) => void
  busy?: boolean
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

/**
 * The confirmation before a closure is applied or lifted: ends, directions, scope, reason, version and
 * what would still keep the segment shut. Nothing is applied while the dialog is open.
 */
export function ClosureReview(p: ClosureReviewProps) {
  const t = useTranslations("boletin.viaria.review")
  const reasonMissing = p.reason.trim().length === 0
  const stillClosed = p.mode === "open" && (p.remaining.length > 0 || p.cutRemains)

  return (
    <Dialog
      kicker={t("kicker", { version: p.version })}
      title={p.mode === "close" ? t("titleClose") : t("titleOpen")}
      okLabel={p.mode === "close" ? t("okClose") : t("okOpen")}
      okTone={p.mode === "close" ? "dan" : "pri"}
      okDisabled={reasonMissing}
      okNote={reasonMissing ? t("reasonRequired") : undefined}
      busy={p.busy}
      blockError={p.error ?? null}
      onOk={p.onConfirm}
      onClose={p.onCancel}
    >
      <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 16px", margin: "0 0 14px" }}>
        <dt className="mut">{t("segment")}</dt>
        <dd style={{ margin: 0 }}>{p.title}</dd>
        <dt className="mut">{t("ends")}</dt>
        <dd style={{ margin: 0 }}>
          {p.ends[0]} → {p.ends[1]}
        </dd>
        <dt className="mut">{t("directions")}</dt>
        <dd style={{ margin: 0 }}>{p.directions}</dd>
        <dt className="mut">{t("scope")}</dt>
        <dd style={{ margin: 0 }}>{p.scope}</dd>
      </dl>

      {p.choices && p.choices.length > 1 && (
        <div style={{ marginBottom: 14 }}>
          <SelectField label={t("cause")} value={p.choice ?? p.choices[0].value} onChange={(v) => p.onChoiceChange?.(v)} options={[...p.choices]} />
        </div>
      )}

      <TextField label={t("reason")} value={p.reason} onChange={p.onReasonChange} maxLength={REASON_MAX} hint={t("reasonHint", { max: REASON_MAX })} error={reasonMissing && p.reason !== "" ? t("reasonRequired") : null} />

      {p.mode === "close" && <p role="note" style={{ margin: "12px 0 0" }}>{t("warnClose")}</p>}
      {stillClosed && (
        <p role="alert" style={{ margin: "12px 0 0", color: "var(--bad)" }}>
          {p.cutRemains ? t("warnCut") : t("warnRemaining", { count: p.remaining.length })}
        </p>
      )}
    </Dialog>
  )
}
