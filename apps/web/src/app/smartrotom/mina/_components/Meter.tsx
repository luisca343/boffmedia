"use client"

import { useTranslations } from "next-intl"
import { BAD, METER_MAX, WARN } from "../_utils/round"
import { useMinaSound } from "../_hooks/useMinaSound"

/**
 * The collapse meter and the sound toggle. Renders two siblings for the dig screen's top bar
 * (Terminar · meter · sound).
 */
export function Meter({ value }: { value: number }) {
  const t = useTranslations("mina.dig")
  const { muted, toggleMuted } = useMinaSound()
  const tone = value >= BAD ? " bad" : value >= WARN ? " warn" : ""
  const label = t("meter.label")

  return (
    <>
      <div className="mn-meter">
        <div className="mn-meter-top">
          <span>{label}</span>
          <span className={`mn-meter-num${tone}`}>{t("meter.value", { value, max: METER_MAX })}</span>
        </div>
        <div className="mn-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={METER_MAX} aria-valuenow={value}>
          <span className={`mn-fill${tone}`} style={{ width: `${(value / METER_MAX) * 100}%` }} />
        </div>
      </div>
      <button type="button" className="mn-btn mn-icon" onClick={toggleMuted} aria-pressed={!muted} aria-label={t("sound")}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
          {muted ? <path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6" /> : <path d="M4 9h4l5-4v14l-5-4H4zM17 9c1.5 2 1.5 4 0 6M19.5 6.5c3 3.5 3 7.5 0 11" />}
        </svg>
      </button>
    </>
  )
}
