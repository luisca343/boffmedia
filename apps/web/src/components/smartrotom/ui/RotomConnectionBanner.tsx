"use client"

import { useTranslations } from "next-intl"
import { useSocketState } from "@/services/useSocketState"
import useSocketStore from "@/stores/useSocketStore"
import { AlertCircle, Wifi, WifiOff } from "@boffmedia/ui"
import { SmartRotomButton } from "@/components/smartrotom/ui"

/**
 * Connection status banner for SmartRotom.
 *
 * Shows when reconnecting or offline, with appropriate messaging and actions.
 * Mounted inside the SmartRotom shell, so it sits below the fixed nav (h-12).
 * Uses SmartRotom's design system (components/smartrotom/ui) for consistency.
 */
export function RotomConnectionBanner() {
  const t = useTranslations("common.connection")
  const { isReconnecting, isOffline, isFailed } = useSocketState()
  const { socket } = useSocketStore()

  // No socket was ever created (logged-out visitor on a public page): the store
  // idles at "offline", which is not a lost connection. A failed state still shows
  // even though the store nulls the socket on failure.
  if (!socket && !isFailed) return null
  if (!(isReconnecting || isOffline || isFailed)) return null

  const handleRetry = () => {
    if (isOffline && socket) {
      socket.connect()
    }
  }

  const tone = isFailed ? "text-sr-bad" : "text-sr-warn"

  return (
    <div
      className={`fixed top-[var(--sr-nav-h,3rem)] left-0 right-0 z-50 px-4 py-2 flex items-center gap-3 text-sm bg-sr-panel text-sr-txt border-b border-sr-line border-l-2 ${
        isFailed ? "border-l-sr-bad" : "border-l-sr-warn"
      }`}
      role="alert"
      aria-live="polite"
      aria-atomic="true"
    >
      {isReconnecting ? (
        <Wifi className={`h-4 w-4 motion-safe:animate-pulse flex-shrink-0 ${tone}`} />
      ) : isFailed ? (
        <AlertCircle className={`h-4 w-4 flex-shrink-0 ${tone}`} />
      ) : (
        <WifiOff className={`h-4 w-4 flex-shrink-0 ${tone}`} />
      )}

      <div className="flex-1">
        {isReconnecting && (
          <span>
            {t("reconnecting")} {t("working")}
          </span>
        )}
        {isOffline && <span>{t("offline")}</span>}
        {isFailed && <span>{t("failed")}</span>}
      </div>

      {isOffline && (
        <SmartRotomButton
          variant="neutral"
          size="sm"
          onClick={handleRetry}
          aria-label={t("tryReconnect")}
          className="flex-shrink-0"
        >
          {t("tryReconnect")}
        </SmartRotomButton>
      )}
    </div>
  )
}
