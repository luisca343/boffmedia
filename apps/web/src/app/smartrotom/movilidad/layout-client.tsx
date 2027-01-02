"use client"

import type { ReactNode } from "react"
import "@/components/smartrotom/vial/vial.css"
import "../gps/gps.css"
import "../garaje/garaje.css"
import "./movilidad.css"

/** The scope root. Movilidad speaks the language of the GPS: its tokens are the `gp-*` ones, declared on `.gp-app`. */
export default function MovilidadLayoutClient({ children }: { children: ReactNode }) {
  return (
    <div className="gp-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-gp-paper font-gp text-gp-ink">
      {children}
    </div>
  )
}
