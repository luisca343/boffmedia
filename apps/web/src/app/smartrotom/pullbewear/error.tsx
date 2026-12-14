"use client"

import { AppErrorFallback } from "@/components/smartrotom/behavior/AppErrorFallback"

export default function PullbewearError({ error, reset }: { error: Error; reset: () => void }) {
  return <AppErrorFallback appName="Pull&Bewear" error={error} reset={reset} />
}
