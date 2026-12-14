"use client"

import { useEffect, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { useGetPerformance } from "@/hooks/_main/useGetPerformance"
import { LoadError, Skeleton, Stamp, type Tone } from "../boletin"

const POLL_MS = 4000
const SAMPLES_MAX = 30

/** `bar` is the kit class that carries the band by pattern (solid ink, hatched, solid red), so colour is never the only cue. */
type Band = { tone: Tone; key: "optimo" | "regular" | "critico"; bar: "adm-bar-ok" | "adm-bar-warn" | "adm-bar-bad" }
const BANDS: Band[] = [
  { tone: "ok", key: "optimo", bar: "adm-bar-ok" },
  { tone: "pend", key: "regular", bar: "adm-bar-warn" },
  { tone: "bad", key: "critico", bar: "adm-bar-bad" },
]

/** Below 10 TPS the server is struggling, below 18 it is slipping, otherwise it holds 20. */
function bandOf(tps: number): Band {
  if (tps < 10) return BANDS[2]
  if (tps < 18) return BANDS[1]
  return BANDS[0]
}

/**
 * Administración › Rendimiento: what the server's performance endpoint answers (TPS, memory, players,
 * uptime), read every few seconds while the screen is open. The endpoint keeps no history, so the
 * series is only what this screen has sampled since it was opened, and it says so.
 */
export function Rendimiento() {
  const t = useTranslations("boletin.admin.rendimiento")
  const format = useFormatter()
  const { performance, error, refetch } = useGetPerformance()
  const [samples, setSamples] = useState<number[]>([])
  const [readAt, setReadAt] = useState<Date | null>(null)

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refetch()
    }
    const iv = setInterval(tick, POLL_MS)
    return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    if (!performance) return
    setReadAt(new Date())
    const tps = parseFloat(performance.tps)
    if (!Number.isNaN(tps)) setSamples((s) => [...s.slice(-(SAMPLES_MAX - 1)), tps])
  }, [performance])

  const head = (
    <div className="pghd">
      <div className="gb-grow">
        <h1 className="h1">{t("title")}</h1>
        <p className="sub" style={{ marginTop: 6 }}>
          {t("sub", { seconds: POLL_MS / 1000 })}
        </p>
      </div>
    </div>
  )

  if (!performance) {
    return (
      <div className="page scroll">
        <div className="in">
          {head}
          {error ? <LoadError onRetry={() => void refetch()} /> : <Skeleton />}
        </div>
      </div>
    )
  }

  const tps = parseFloat(performance.tps)
  const tpsOk = !Number.isNaN(tps)
  const band = bandOf(tpsOk ? tps : 0)
  const memory = Number(performance.memory)
  const maxSample = Math.max(...samples, 20)

  return (
    <div className="page scroll">
      <div className="in">
        {head}
        <div className="hstack" style={{ margin: "16px 0 6px", gap: 12 }}>
          {tpsOk ? <Stamp tone={band.tone}>{t(`state.${band.key}`)}</Stamp> : <Stamp tone="neu">{t("state.unknown")}</Stamp>}
          {error && <span className="why">{t("stale")}</span>}
        </div>
        <div className="kpis" style={{ marginTop: 10 }}>
          <div className="kpi">
            <span className="kick">{t("tps")}</span>
            <div className="num">{tpsOk ? tps.toFixed(2) : "—"}</div>
            <div className="meter" style={{ marginTop: 8 }} role="img" aria-label={t("tpsMeter", { tps: tpsOk ? tps.toFixed(1) : "—" })}>
              <span className={band.bar} style={{ width: `${tpsOk ? Math.min(100, Math.max(0, (tps / 20) * 100)) : 0}%` }} />
            </div>
            <div className="d">{t("tpsNote")}</div>
          </div>
          <div className="kpi">
            <span className="kick">{t("memory")}</span>
            <div className="num">{Number.isFinite(memory) ? `${memory.toFixed(1)}%` : "—"}</div>
            <div className="meter" style={{ marginTop: 8 }} role="img" aria-label={t("memoryMeter", { pct: Number.isFinite(memory) ? memory.toFixed(0) : "—" })}>
              <span className={memory > 85 ? "adm-bar-bad" : "adm-bar-ok"} style={{ width: `${Number.isFinite(memory) ? Math.min(100, Math.max(0, memory)) : 0}%` }} />
            </div>
            <div className="d">{t("memoryNote")}</div>
          </div>
          <div className="kpi">
            <span className="kick">{t("players")}</span>
            <div className="num">{performance.players == null ? "—" : performance.players}</div>
            <div className="d">{t("playersNote")}</div>
          </div>
          <div className="kpi">
            <span className="kick">{t("uptime")}</span>
            <div className="num" style={{ fontSize: 22 }}>
              {performance.uptime == null || performance.uptime === "" ? "—" : String(performance.uptime)}
            </div>
            <div className="d">{readAt ? t("readAt", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }) : ""}</div>
          </div>
        </div>

        <section style={{ marginTop: 26 }} aria-label={t("seriesTitle")}>
          <div className="kick">{t("seriesTitle")}</div>
          <p className="hint" style={{ marginTop: 4 }}>
            {t("seriesNote", { seconds: POLL_MS / 1000 })}
          </p>
          <div className="adm-chart" role="img" aria-label={t("seriesLabel", { count: samples.length })}>
            {samples.map((v, i) => (
              <span key={i} className={bandOf(v).bar} title={v.toFixed(1)} style={{ height: `${(v / maxSample) * 100}%` }} />
            ))}
          </div>
          <div className="hstack mono mut" style={{ justifyContent: "space-between", fontSize: 12, marginTop: 6 }}>
            <span>{t("seriesMax")}</span>
            <span>{t("seriesNow", { tps: tpsOk ? tps.toFixed(1) : "—" })}</span>
          </div>
          <div className="adm-legend" style={{ marginTop: 10 }}>
            {BANDS.map((b) => (
              <span key={b.key} className="hint">
                <span className={`adm-key ${b.bar}`} aria-hidden="true" />
                {t(`legend.${b.key}`)}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
