"use client"

import { Suspense } from "react"
import { TratosView } from "../_components/tratos/TratosView"

/** Tratos: everything in motion, what is on the player's side first. `?trato=` opens one. */
export default function TratosPage() {
  return (
    <Suspense fallback={null}>
      <TratosView />
    </Suspense>
  )
}
