"use client"

import type { ReactNode } from "react"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { AppQueryProvider as TaxiQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"

/**
 * The taxi's scope root. Every `tx-*` token resolves off `.tx-app`, and `data-theme` swaps
 * Noche for Día — the mode comes from the one platform theme picker, never from an in-app
 * toggle. `.tx-app` is also the size container the whole layout answers to, so the browser
 * and the game window lay out by the same rules. The page renders the one `.tx-in` inside.
 *
 * The height is pinned explicitly (viewport minus the 3rem Rotom nav) rather than chained
 * up through AppWrapper's flex tree with `h-full` — the same way Starbank, ChatApp and
 * Notas root themselves. A size container with no definite height collapses to nothing.
 */
export default function TaxiLayout({ children }: { children: ReactNode }) {
  const mode = useRotomMode()

  return (
    <TaxiQueryProvider>
      <div
        className="tx-app h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 bg-tx-bg font-tx text-tx-ink"
        data-theme={mode}
      >
        {children}
      </div>
    </TaxiQueryProvider>
  )
}
