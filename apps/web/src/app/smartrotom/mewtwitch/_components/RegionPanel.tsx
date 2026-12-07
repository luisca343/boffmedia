"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { RegionState } from "@/components/smartrotom/behavior/media/regionState"
import { Button, StatePanel } from "./ui"

type Failed = Extract<RegionState, { kind: "error" | "offline" }>

/** Twitch-States: the failure retries by itself every 20 s and says so. */
export const AUTO_RETRY_S = 20

/** Counts down from `from`, calls `onZero` and starts over. Idle when `active` is false. */
function useCountdown(active: boolean, from: number, onZero: () => void): number {
  const [left, setLeft] = useState(from)
  // `onZero` changes on every render of the caller; the timer must not restart with it.
  const zero = useRef(onZero)
  zero.current = onZero
  useEffect(() => {
    setLeft(from)
    if (!active) return
    let n = from
    const id = setInterval(() => {
      n -= 1
      if (n <= 0) {
        n = from
        zero.current()
      }
      setLeft(n)
    }, 1000)
    return () => clearInterval(id)
  }, [active, from])
  return left
}

/**
 * Draws the error and offline states of any region as the Twitch-States panel
 * (D-09). An error says so (role=alert, mono code line, "Twitch no responde");
 * it is never an empty list. `extra` adds a secondary action.
 */
export function RegionPanel({ state, extra, className }: { state: Failed; extra?: ReactNode; className?: string }) {
  const t = useTranslations("mewtwitch.states")
  const failed = state.kind === "error"
  const left = useCountdown(failed, AUTO_RETRY_S, state.retry)

  if (state.kind === "offline") {
    return (
      <StatePanel
        kind="offline"
        title={t("offlineTitle")}
        body={t("offlineBody")}
        className={className}
        actions={
          <Button variant="outline" onClick={state.retry}>
            {t("retry")}
          </Button>
        }
      />
    )
  }

  const code = `${t("errorWord")} ${state.status || state.code} · helix/${state.endpoint || "?"}`
  const body =
    state.code === "not_configured" ? (
      t("errorNotConfigured")
    ) : (
      <>
        {t("errorBody")}{" "}
        <span aria-hidden="true">{t("errorCountdown", { seconds: left })}</span>
        <span className="sr-only">{t("errorCountdownSr")}</span>
      </>
    )
  return (
    <StatePanel
      kind="error"
      code={code}
      title={t("errorTitle")}
      body={body}
      className={className}
      actions={
        <>
          <Button variant="primary" onClick={state.retry}>
            {t("retryNow")}
          </Button>
          {extra}
        </>
      }
    />
  )
}
