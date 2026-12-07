"use client"

import type { ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { intlLocale } from "@boffmedia/ui/locale"
import type { RegionState } from "@/components/smartrotom/behavior/media/regionState"
import { nextQuotaReset } from "../_utils/quota"
import { Button, StatePanel } from "./ui"

type Failed = Extract<RegionState, { kind: "error" | "offline" }>

/**
 * Draws the error and offline states of any region as the Tube-States box
 * (D-09). An error says so (role=alert, "Error al cargar"); it is never an
 * empty list. `extra` adds a secondary action next to Reintentar.
 */
export function RegionPanel({ state, extra, className }: { state: Failed; extra?: ReactNode; className?: string }) {
  const t = useTranslations("mewtube.states")
  const locale = useLocale()

  if (state.kind === "offline") {
    return (
      <StatePanel
        kind="offline"
        label={t("offlineLabel")}
        title={t("offlineTitle")}
        body={t("offlineBody")}
        className={className}
        actions={
          <Button variant="quiet" onClick={state.retry}>
            {t("retry")}
          </Button>
        }
      />
    )
  }

  let body: string
  if (state.code === "quota_exceeded") {
    const time = new Intl.DateTimeFormat(intlLocale(locale), {
      hour: "2-digit",
      minute: "2-digit",
    }).format(nextQuotaReset())
    body = t("errorQuota", { time })
  } else if (state.code === "not_configured" || state.serverCode === "MEDIA_UPSTREAM_NOT_CONFIGURED") {
    body = t("errorNotConfigured")
  } else {
    body = t("errorBody")
  }
  return (
    <StatePanel
      kind="error"
      label={t("errorLabel")}
      title={
        state.source === "server" && state.serverCode !== "MEDIA_YOUTUBE_UNAVAILABLE"
          ? t("errorTitleServer")
          : t("errorTitle")
      }
      body={body}
      className={className}
      actions={
        <>
          <Button variant="accent" onClick={state.retry}>
            {t("retry")}
          </Button>
          {extra}
        </>
      }
    />
  )
}
