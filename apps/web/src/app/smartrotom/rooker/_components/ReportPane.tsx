"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { REPORT_REASONS, type ReportReason } from "@/services/api/boffmedia/moderationService"
import { cn } from "@/lib/utils"
import { Button, Icon, Textarea } from "./ui"
import { useBlock, useReport } from "../_hooks/queries"
import { usePaneStore } from "../_stores/paneStore"

const DETAIL_MAX = 500

/**
 * Denunciar, as the `denuncia` overlay of the reading pane. A reason and an optional few
 * words; the existing moderation report does the rest, so the author never learns who
 * reported. Afterwards the pane confirms and offers «Bloquear también»; a failure of any
 * kind (a rate limit included) gets one generic message and the form stays as it was.
 */
export function ReportPane() {
  const t = useTranslations("rooker")
  const target = usePaneStore((s) => s.report)
  const closeOverlay = usePaneStore((s) => s.closeOverlay)
  const report = useReport()
  const block = useBlock()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [detail, setDetail] = useState("")
  const [failed, setFailed] = useState(false)
  const [sent, setSent] = useState<{ duplicate: boolean } | null>(null)

  if (!target) return null

  const submit = () => {
    if (!reason || report.isPending) return
    setFailed(false)
    report.mutate(
      { postId: target.postId, reason, detail: detail.trim() || undefined },
      {
        onSuccess: (ack) => setSent({ duplicate: ack.duplicate }),
        onError: () => setFailed(true),
      },
    )
  }

  if (sent) {
    return (
      <div className="flex min-h-full flex-col gap-4 px-rk-x py-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-rk-accent/15 text-rk-accent-ink">
            <Icon name="check" size={20} />
          </span>
          <h3 className="font-rk-display text-[1.125rem] font-extrabold text-rk-fg">{t("report.sent.title")}</h3>
        </div>
        <p className="text-[0.9375rem] leading-relaxed text-rk-fg-muted">
          {sent.duplicate ? t("report.sent.duplicate") : t("report.sent.body")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="accent" onClick={closeOverlay}>
            {t("report.sent.keepReading")}
          </Button>
          <Button
            variant="bad"
            loading={block.isPending}
            onClick={() => {
              void block.apply({ uuid: target.authorUuid, name: target.authorName }).then(closeOverlay)
            }}
          >
            {t("report.blockToo", { name: target.authorName })}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-col gap-4 px-rk-x py-4">
        <p className="text-[0.9375rem] leading-relaxed text-rk-fg-muted">{t("report.intro")}</p>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1.5 text-[0.8125rem] font-bold uppercase tracking-wide text-rk-fg-muted">
            {t("report.reasonLabel")}
          </legend>
          {REPORT_REASONS.map((r) => (
            <label
              key={r}
              className={cn(
                "flex min-h-[2.75rem] cursor-pointer items-center gap-3 rounded-rk border px-3 text-[0.9375rem] transition-colors",
                reason === r
                  ? "border-rk-accent bg-rk-accent/10 text-rk-fg"
                  : "border-rk-line text-rk-fg hover:bg-rk-elevated",
              )}
            >
              <input
                type="radio"
                name="rk-report-reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="h-4 w-4 flex-none accent-[rgb(var(--rk-accent))]"
              />
              {t(`report.reasons.${r}`)}
            </label>
          ))}
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className="text-[0.8125rem] font-bold uppercase tracking-wide text-rk-fg-muted">
            {t("report.detailLabel")}
          </span>
          <Textarea
            value={detail}
            onChange={(e) => setDetail(e.target.value.slice(0, DETAIL_MAX))}
            rows={3}
            maxLength={DETAIL_MAX}
            placeholder={t("report.detailPlaceholder")}
          />
        </label>
      </div>

      <div className="flex-1" />

      <div className="sticky bottom-0 flex flex-none items-center gap-3 border-t border-rk-line bg-rk-panel px-rk-x py-3">
        <p role={failed ? "alert" : undefined} className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-rk-bad-ink">
          {failed ? t("report.failed") : null}
        </p>
        <Button variant="neutral" onClick={closeOverlay}>
          {t("report.cancel")}
        </Button>
        <Button variant="accent" onClick={submit} disabled={!reason} loading={report.isPending}>
          {t("report.submit")}
        </Button>
      </div>
    </div>
  )
}
