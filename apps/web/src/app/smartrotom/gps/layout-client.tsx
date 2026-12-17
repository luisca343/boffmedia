"use client"

import type { ReactNode } from "react"

/**
 * The GPS scope root: every `gp-*` colour token is declared on `.gp-app` (Tailwind base layer).
 * Same height contract as the other SmartRotom apps; the plan fills the space above the RotomNav.
 */
export default function GpsLayoutClient({ children }: { children: ReactNode }) {
  return (
    <div className="gp-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-gp-paper font-gp text-gp-ink">
      {children}
    </div>
  )
}
