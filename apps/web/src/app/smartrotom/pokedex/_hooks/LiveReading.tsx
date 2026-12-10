"use client"

import { createContext, useContext, type ReactNode } from "react"
import { useLiveSpawns } from "./useLiveSpawns"

type LiveReading = ReturnType<typeof useLiveSpawns>

const LiveReadingContext = createContext<LiveReading | null>(null)

/** The one spawn reader of the Pokédex: mounted once at the layout, read by every screen. */
export function LiveReadingProvider({ children }: { children: ReactNode }) {
  const reading = useLiveSpawns()
  return <LiveReadingContext.Provider value={reading}>{children}</LiveReadingContext.Provider>
}

export function useLiveReading(): LiveReading {
  const reading = useContext(LiveReadingContext)
  if (!reading) throw new Error("useLiveReading must be used inside LiveReadingProvider")
  return reading
}
