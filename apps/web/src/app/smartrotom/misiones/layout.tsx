"use client"

import { useRef, type ReactNode } from "react"
import { BoardProvider, useBoard } from "./_hooks/useBoard"
import { useLoopPause } from "./_hooks/useLoopPause"
import { QuestLetter } from "./_components/QuestLetter"
import { ReplaceTrackedDialog } from "./_components/ReplaceTrackedDialog"
import { MobileRail, SideRail } from "./_components/SideRail"

/**
 * The tavern: a wooden rail of sign posts and the cork board in its frame. The
 * letter lives here, not on a page, because every screen can raise it.
 */
function Tavern({ children }: { children: ReactNode }) {
  const { openQuest, open, replaceFor } = useBoard()
  const rootRef = useRef<HTMLDivElement>(null)
  useLoopPause(rootRef)

  return (
    // The shell height is computed, not inherited: AppWrapper's `main` is a
    // `flex-1` child of a `min-h-screen` column, so a percentage `h-full` never
    // resolves and the tavern would collapse to its content. Same clamp as
    // Starbank / Notas / Taxi — the viewport minus the 3rem RotomNav.
    <div
      ref={rootRef}
      className="ms-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-ms-board-3 font-ms md:flex-row"
    >
      <SideRail />
      <MobileRail />

      <div className="ms-board-frame flex min-h-0 min-w-0 flex-1">
        <main className="ms-cork ms-scroll relative min-w-0 flex-1 overflow-auto">
          <div className="ms-zoom relative z-[1] flex min-h-full flex-col gap-5 px-5 py-6 sm:px-8">{children}</div>
        </main>
      </div>

      {openQuest && <QuestLetter quest={openQuest} onClose={() => open(null)} />}
      {replaceFor && <ReplaceTrackedDialog />}
    </div>
  )
}

export default function MisionesLayout({ children }: { children: ReactNode }) {
  return (
    <BoardProvider>
      <Tavern>{children}</Tavern>
    </BoardProvider>
  )
}
