"use client"

import { useTranslations } from "next-intl"
import { Button, Icon } from "./ui"

export interface OfflineBannerProps {
  onRetry: () => void
}

/** Shown while the browser is offline. The games still work; the server does not. */
export function OfflineBanner({ onRetry }: OfflineBannerProps) {
  const t = useTranslations("arcade")
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-ar-amber/40 bg-ar-amber/[.1] px-4 py-2 font-ar text-[0.8125rem] text-ar-ink sm:px-7"
    >
      <span aria-hidden className="inline-flex text-ar-amber">
        <Icon.WifiOff s={18} />
      </span>
      <span className="min-w-0 flex-1">{t("offline.message")}</span>
      <Button variant="neutral" size="sm" onClick={onRetry}>
        {t("offline.retry")}
      </Button>
    </div>
  )
}
