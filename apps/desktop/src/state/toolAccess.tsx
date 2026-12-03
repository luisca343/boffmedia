import { useEffect, useSyncExternalStore, type ReactNode } from "react"
import { ToolAccessProvider, useToolSession } from "@boffmedia/tool-kit"

import {
  getToolAccessSnapshot,
  loadToolAccess,
  primeToolAccessFromCache,
  refreshToolAccess,
  subscribeToolAccess,
} from "../services/toolAccess"

/**
 * Feeds the kit's access context from the desktop store: cache first, then the
 * network on start, then again whenever the window regains focus (throttled in
 * the service). `focus` is a plain DOM event, so the runtime bridge is not needed here.
 */
export function ToolAccessHostProvider({ children }: { children: ReactNode }) {
  const access = useSyncExternalStore(
    subscribeToolAccess,
    getToolAccessSnapshot,
    getToolAccessSnapshot,
  )
  const roles = useToolSession().user?.roles

  useEffect(() => {
    void primeToolAccessFromCache().then(() => loadToolAccess())
    const onFocus = () => void refreshToolAccess()
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [])

  return (
    <ToolAccessProvider access={access} roles={roles}>
      {children}
    </ToolAccessProvider>
  )
}
