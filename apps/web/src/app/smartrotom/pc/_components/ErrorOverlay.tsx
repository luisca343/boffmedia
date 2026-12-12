"use client"

import { useTranslations } from "next-intl"
import { StateScreen } from "./StateScreen"

export interface ErrorOverlayProps {
  /** Re-reads the data. Never a page reload: the board keeps its state. */
  onRetry: () => void
  /** HTTP status of the failed read; 503 means the storage service itself is down. */
  status?: number | null
  /** The real failure, when there is one worth showing. */
  message?: string
}

/** Shown when a PC query actually failed — never as a demo state. */
export function ErrorOverlay({ onRetry, status, message }: ErrorOverlayProps) {
  const t = useTranslations("pc")
  const storageDown = status === 503
  return (
    <div
      role="alert"
      className="fixed inset-0 z-[290] flex animate-pc-fade flex-col bg-[rgb(4_7_14_/_.9)] backdrop-blur-sm motion-reduce:animate-none"
    >
      <StateScreen
        icon="wifiOff"
        tone="bad"
        title={storageDown ? t("error.storageDownTitle") : t("error.title")}
        body={storageDown ? t("error.storageDownBody") : message || t("error.retry")}
        action={{ label: t("common.retry"), onClick: onRetry, icon: "refresh" }}
      />
    </div>
  )
}
