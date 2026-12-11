"use client"
import type { ReactNode, Ref } from "react"

// Shared secondary-page shell: one internally-scrolling region (the page's <main> is AppWrapper's) that fills the area under the band.
// `scrollRef` exposes the scroller for screens that restore their scroll position (the Pokémon index).
export function ScreenShell({ children, scrollRef }: { children: ReactNode; scrollRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={scrollRef} className="flex h-full min-w-0 flex-col gap-[1.375rem] overflow-auto p-4 sm:p-[24px_28px] pk-compact:gap-3 pk-compact:py-3">
      {children}
    </div>
  )
}
