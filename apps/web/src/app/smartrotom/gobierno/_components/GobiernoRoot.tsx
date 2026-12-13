"use client"

import type { ReactNode } from "react"
import { AppQueryProvider as GobiernoQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { useGobiernoSockets } from "../_hooks/useGobiernoSockets"

/**
 * Shared root for both Gobierno route groups ((boletin) and (anteriores)): one query
 * cache and one realtime subscription, so a case changed in the old tools shows up in the
 * new screens and the other way round. It holds no gate and no chrome; each group's own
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
