"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import { useSessionExpired } from "@/features/SessionExpiredContext"

/**
 * Opens the session-expired dialog when the session is still there but has
 * lost its access token.
 *
 * That happens when the API answers a refresh with a terminal code (reuse
 * detected, refresh token unknown, a second factor now required): authOptions
 * drops both tokens but NextAuth keeps the session, so the page still looks
 * signed in while every call is refused and the socket cannot connect. Without
 * this, the only symptom was a page that quietly did nothing.
 *
 * A pending second factor also has no token; TwoFactorGate owns that case.
 * Mounted once in GlobalProviders; renders nothing.
 */
export function DeadSessionWatcher() {
  const { data: session, status } = useSession()
  const pathname = usePathname()
  const { openDialog, isOpen } = useSessionExpired()

  const dead =
    status === "authenticated" &&
    !!session?.user &&
    !session.user.twoFactorPending &&
    !session.user.accessToken

  // Once per dead session: closing the dialog must stick, not reopen at once.
  const shown = React.useRef(false)

  React.useEffect(() => {
    if (!dead) {
      shown.current = false
      return
    }
    if (shown.current || isOpen) return
    if (pathname?.startsWith("/entrar")) return
    shown.current = true
    openDialog("expired", pathname ?? undefined)
  }, [dead, isOpen, pathname, openDialog])

  return null
}
