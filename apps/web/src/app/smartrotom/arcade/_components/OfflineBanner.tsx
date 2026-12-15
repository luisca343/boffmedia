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
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b-2 border-ar-acc/50 bg-ar-acc/10 px-4 py-2 font-ar text-[14px] text-ar-ink arw-1100:px-8"
    >
      <span aria-hidden className="inline-flex text-ar-acc">
        <Icon.WifiOff s={18} />
      </span>
      <span className="min-w-0 flex-1">{t("offline.message")}</span>
      <Button variant="neutral" size="sm" onClick={onRetry}>
        {t("offline.retry")}
      </Button>
    </div>
  )
}
