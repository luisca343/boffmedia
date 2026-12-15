"use client"

import { useSyncExternalStore } from "react"
import { useTranslations } from "next-intl"
import { Button, Icon } from "../ui"
import { useLoginPrompt } from "../modals/LoginPromptModal"

function subscribe(cb: () => void) {
  window.addEventListener("online", cb)
  window.addEventListener("offline", cb)
  return () => {
    window.removeEventListener("online", cb)
    window.removeEventListener("offline", cb)
  }
}

/** `true` unless the browser says it is offline. SSR assumes online: no banner flash. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )
}

/**
 * The two strips under the top bar. Offline: the last grid stays on screen (react-query
 * keeps its data), the banner says it may be stale. Signed out: the market is readable by
 * anyone, so this is a line, not a wall.
 */
export function Banners({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("wigglypop")
  const online = useOnline()
  const ask = useLoginPrompt((s) => s.ask)
  return (
    <>
      {!online && (
        <div role="status" className="wp-banner wp-off">
          <Icon name="wifiOff" size={16} />
          {t("banners.offline")}
        </div>
      )}
      {!signedIn && (
        <div className="wp-banner wp-out">
          <Icon name="user" size={16} />
          {t("banners.signedOut")}
          <Button variant="neutral" size="sm" onClick={ask}>
            {t("login.signIn")}
          </Button>
        </div>
      )}
    </>
  )
}
