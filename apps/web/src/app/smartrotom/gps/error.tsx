"use client"

import { AppErrorFallback } from "@/components/smartrotom/behavior/AppErrorFallback"

export default function GpsError({ error, reset }: { error: Error; reset: () => void }) {
  return <AppErrorFallback appName="GPS" error={error} reset={reset} />
}
