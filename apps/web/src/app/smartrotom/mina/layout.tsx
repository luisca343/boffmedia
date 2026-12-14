import type { ReactNode } from "react"
import { AppQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import "./mina.css"

// One query cache for the menu and the dig screen, so a saved round reaches the
// energy, history and unclaimed readouts without refetch storms.
export default function MinaLayout({ children }: { children: ReactNode }) {
  return (
    <AppQueryProvider>
      {/* Definite height, not h-full: AppWrapper's main is flex-1 inside a min-h-screen column,
          so a percentage never resolves and the container queries would have nothing to measure.
          Viewport minus the 3rem RotomNav, like Starbank / Notas / Misiones. */}
      <div className="mn-app relative h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 overflow-hidden">
        {children}
      </div>
    </AppQueryProvider>
  )
}
