"use client"
import type { ReactNode, Ref } from "react"
import { HubSidebar } from "./HubSidebar"

// Shared secondary-page shell: fixed sidebar + internally-scrolling main. `scrollRef` exposes the
// scroller for screens that restore their scroll position (the Pokémon index).
export function ScreenShell({ children, scrollRef }: { children: ReactNode; scrollRef?: Ref<HTMLElement> }) {
  return (
    <div className="flex h-full">
      <HubSidebar />
      <main ref={scrollRef} className="flex min-w-0 flex-1 flex-col gap-[1.375rem] overflow-auto p-4 max-lg:pb-24 sm:p-[24px_28px] sm:max-lg:pb-24">
        {children}
      </main>
    </div>
  )
}
