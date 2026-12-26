"use client"

import type { ReactNode } from "react"
import "@/components/smartrotom/vial/vial.css"
import "./garaje.css"

/**
 * The Garaje scope root: every `gj-*` colour token is declared on `.gj-app` (Tailwind base layer).
 * Same height contract as the other SmartRotom apps: the screen fills the space above the RotomNav
 * and scrolls inside itself.
 */
export default function GarajeLayoutClient({ children }: { children: ReactNode }) {
  return <div className="gj-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-gj-wall font-gj text-gj-ink">{children}</div>
}
