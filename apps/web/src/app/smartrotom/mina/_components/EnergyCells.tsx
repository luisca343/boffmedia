"use client"

import { useTranslations } from "next-intl"
import { useMinaAccount } from "../_hooks/queries"
import { useEnergyClock } from "../_hooks/useEnergyClock"
import { clock } from "../_utils/format"

const CELLS = 10

function WarnIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />
    </svg>
  )
}

interface EnergyCellsProps {
  /** The results card's footer: the same cells and line, laid out by `.mn-res-*`. */
  compact?: boolean
}

/** The player's energy: ten cells, the count and the countdown — or the reason it cannot be shown. */
export function EnergyCells({ compact = false }: EnergyCellsProps) {
  const t = useTranslations("mina")
  const account = useMinaAccount()
  const energy = useEnergyClock()

  const cellsClass = compact ? "mn-cells mn-res-cells" : "mn-cells"
  const topClass = compact ? "mn-res-en" : "mn-en-top"
  const wrap = (children: React.ReactNode) => (compact ? <>{children}</> : <div className="mn-en">{children}</div>)

  // Reasons that replace the bar. Gate notes carry no button: nothing here can fix them.
  const gate = account.state === "signedOut" ? "signedOut" : account.state === "unlinked" ? "unlinked" : null
  const retryable = gate ? null : account.offline ? "offline" : energy.error && !energy.query.data ? "failed" : null
  const note = gate ?? retryable

  if (note) {
    return wrap(
      <div className={`mn-note ${gate ? "warn" : "bad"}`} role="status">
        <WarnIcon />
        <span className="mn-note-t">
          <b>{t(`energy.note.${note}.title`)}</b>
          <span>{t(`energy.note.${note}.text`)}</span>
        </span>
        {retryable ? (
          <button type="button" className="mn-btn sm" onClick={() => void energy.refetch()}>
            {t("energy.retry")}
          </button>
        ) : null}
      </div>,
    )
  }

  if (account.state === "loading" || energy.loading) {
    return wrap(
      <>
        <div className={topClass}>
          <span className="mn-sk" style={{ width: 96, height: 16 }} />
          <span className="mn-sk" style={{ width: 120, height: 16 }} />
        </div>
        <div className={cellsClass} role="img" aria-label={t("energy.loadingAria")}>
          {Array.from({ length: CELLS }, (_, i) => (
            <span key={i} className="mn-cell-e sk" />
          ))}
        </div>
      </>,
    )
  }

  return wrap(
    <>
      <div className={topClass}>
        <span>{t("energy.label", { energy: energy.energy, max: energy.max })}</span>
        <span>{energy.full ? t("energy.full") : t("energy.next", { time: clock(energy.remainingMs) })}</span>
      </div>
      <div className={cellsClass} role="img" aria-label={t("energy.aria", { energy: energy.energy, max: energy.max })}>
        {Array.from({ length: CELLS }, (_, i) => (
          <span key={i} className={i < energy.energy ? "mn-cell-e on" : "mn-cell-e"}>
            {i === energy.energy && !energy.full ? <span className="mn-cell-fill" style={{ height: `${Math.round(energy.nextFill * 100)}%` }} /> : null}
            <span className="mn-cell-n">{i + 1}</span>
          </span>
        ))}
      </div>
    </>,
  )
}
