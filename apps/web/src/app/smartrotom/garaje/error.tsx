"use client"

import { AppErrorFallback } from "@/components/smartrotom/behavior/AppErrorFallback"

export default function GarajeError({ error, reset }: { error: Error; reset: () => void }) {
  return <AppErrorFallback appName="Garaje" error={error} reset={reset} />
}
