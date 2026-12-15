"use client"

import { Suspense } from "react"
import { MercadoView } from "./_components/mercado/MercadoView"

/** The market. `useSearchParams` needs a Suspense ancestor; the shell's own is above the top bar only. */
export default function WigglypopPage() {
  return (
    <Suspense fallback={null}>
      <MercadoView />
    </Suspense>
  )
}
