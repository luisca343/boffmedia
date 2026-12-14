"use client"

import type { ReactNode } from "react"
import { AppQueryProvider as GobiernoQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { useGobiernoSockets } from "../_hooks/useGobiernoSockets"

/**
 * Shared root of the Gobierno routes: one query
 * cache and one realtime subscription, so a case changed on one screen shows up on the
 * others. It holds no gate and no chrome; the group's own
 * layout decides who gets in and what surrounds the page.
 */
export function GobiernoRoot({ children }: { children: ReactNode }) {
  return (
    <GobiernoQueryProvider>
      <Sockets />
      {children}
    </GobiernoQueryProvider>
  )
}

/** The sockets hook reads the query client, so it has to sit under the provider. */
function Sockets() {
  useGobiernoSockets()
  return null
}
