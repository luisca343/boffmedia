"use client"

import { useTranslations } from "next-intl"
import { Icon } from "./ui"

export interface OfflineBannerProps {
  /** Overrides the default reason, e.g. when the API (not the browser) is unreachable. */
  body?: string
}

/**
 * Persistent and loud on purpose: while it shows, every write is blocked, and the
 * board keeps the last data it read. Callers render it only while offline.
 */
export function OfflineBanner({ body }: OfflineBannerProps) {
  const t = useTranslations("pc")
  return (
    <div
      role="status"
      className="flex flex-none items-center gap-3 border-y border-pc-bad/50 bg-pc-bad/[.14] px-4 py-2.5 font-pc text-[0.84375rem] text-pc-fg"
    >
      <Icon name="wifiOff" size={18} className="flex-none text-pc-bad" />
      <span className="min-w-0">
        <b className="font-semibold">{t("offline.title")}</b>
        <span className="text-pc-fg-muted"> · {body ?? t("offline.body")}</span>
      </span>
    </div>
  )
}
