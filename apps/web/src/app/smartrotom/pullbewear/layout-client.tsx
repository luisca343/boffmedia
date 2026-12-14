"use client"

import { useEffect, type ReactNode } from "react"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { AppQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { useBoffSession } from "@/services/useBoffSession"
import { PbShell } from "./_components/PbShell"
import { useBasketStore } from "./_stores/basketStore"

/**
 * The basket belongs to a player and lives in localStorage, which does not exist during SSR, so it
 * is read in an effect once the session says whose it is. A guest gets an empty, unsaved basket.
 */
function BasketSync() {
  const { session, status } = useBoffSession()
  const uuid = session?.user?.smartRotomUser?.uuid ?? null
  const hydrate = useBasketStore((s) => s.hydrate)
  useEffect(() => {
    if (status === "loading") return
    hydrate(uuid)
  }, [status, uuid, hydrate])
  return null
}

/**
 * Pull&Bewear's scope root. Every `pb-*` token resolves off `.pb-app`, which is also the `pb` size
 * container the shell reads (pbq-* variants): the layout follows the box the app is drawn in, the
 * Minecraft window included. `data-theme` comes from the platform picker, never an in-app toggle.
 *
 * The height is pinned explicitly (viewport minus the 3rem Rotom nav) rather than chained up
 * through AppWrapper's flex tree with `h-full`, the way Taxi and Rooker root themselves: a size
 * container needs a resolved height or the scroll areas collapse.
 */
export default function PullbewearLayout({ children }: { children: ReactNode }) {
  const mode = useRotomMode()
  return (
    <AppQueryProvider>
      <BasketSync />
      <div
        className="pb-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-pb-bg font-pb text-[14px] font-medium leading-[1.4] text-pb-ink antialiased"
        data-theme={mode}
      >
        <PbShell>{children}</PbShell>
      </div>
    </AppQueryProvider>
  )
}
