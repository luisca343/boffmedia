"use client"

import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { useSocketState } from "@/services/useSocketState"
import useSocketStore from "@/stores/useSocketStore"
import { AlertCircle, Wifi, WifiOff } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { SmartRotomButton, SrNotice } from "@/components/smartrotom/ui"

/**
 * Connection status banner for SmartRotom.
 *
 * Shows when reconnecting or offline, with appropriate messaging and actions.
 * Fixed just below the Rotom bar. While it shows it publishes its height as
 * --sr-banner-h on #smartrotom (AppWrapper), which folds it into --sr-nav-h: every app
 * sizes itself below --sr-nav-h, so the banner pushes the apps down instead of covering
 * their top row (tabs, pane headers, the close button on phones).
 * Uses SmartRotom's design system (components/smartrotom/ui) for consistency.
 */
export function RotomConnectionBanner() {
  const t = useTranslations("common.connection")
  const { isReconnecting, isOffline, isFailed } = useSocketState()
  const { socket } = useSocketStore()

  const ref = useRef<HTMLDivElement>(null)

  // No socket was ever created (logged-out visitor on a public page): the store
  // idles at "offline", which is not a lost connection. A failed state still shows
  // even though the store nulls the socket on failure.
  const visible = (Boolean(socket) || isFailed) && (isReconnecting || isOffline || isFailed)

  useEffect(() => {
    const root = document.getElementById("smartrotom")
    const el = ref.current
    if (!visible || !root || !el) return
    const publish = () => root.style.setProperty("--sr-banner-h", `${el.offsetHeight}px`)
    publish()
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty("--sr-banner-h")
    }
  }, [visible])

  if (!visible) return null

  const handleRetry = () => {
    if (isOffline && socket) {
      socket.connect()
    }
  }

  const tone = isFailed ? "text-sr-bad" : "text-sr-warn"

  const icon = isReconnecting ? (
    <Wifi className={cn("h-4 w-4 motion-safe:animate-pulse", tone)} aria-hidden="true" />
  ) : isFailed ? (
    <AlertCircle className={cn("h-4 w-4", tone)} aria-hidden="true" />
  ) : (
    <WifiOff className={cn("h-4 w-4", tone)} aria-hidden="true" />
  )

  return (
    <div ref={ref} className="fixed top-[var(--sr-bar-h,3rem)] left-0 right-0 z-50">
      <SrNotice
        variant={isFailed ? "bad" : "warn"}
        icon={icon}
        role="alert"
        aria-live="polite"
        aria-atomic="true"
        action={
          isOffline ? (
            <SmartRotomButton
              variant="neutral"
              size="sm"
              onClick={handleRetry}
              aria-label={t("tryReconnect")}
            >
              {t("tryReconnect")}
            </SmartRotomButton>
          ) : undefined
        }
      >
        {isReconnecting && (
          <span>
            {t("reconnecting")} {t("working")}
          </span>
        )}
        {isOffline && <span>{t("offline")}</span>}
        {isFailed && <span>{t("failed")}</span>}
      </SrNotice>
    </div>
  )
}
