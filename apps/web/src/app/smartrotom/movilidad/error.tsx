"use client"

import { AppErrorFallback } from "@/components/smartrotom/behavior/AppErrorFallback"

export default function MovilidadError({ error, reset }: { error: Error; reset: () => void }) {
  return <AppErrorFallback appName="Movilidad" error={error} reset={reset} />
}
