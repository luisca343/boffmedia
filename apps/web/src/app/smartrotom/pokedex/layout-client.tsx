"use client"
import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { useLoadPokedex, usePokedexData } from "@/hooks/usePokedexData"
import { LoadingScreen } from "@/components/smartrotom/Loading"
import { LiveReadingProvider } from "./_hooks/LiveReading"
import { PokedexBand } from "./_components/PokedexBand"

const HOME = "/smartrotom/pokedex"
const REGISTRO = `${HOME}/registro`

// The orange band is the app's frame: it shows in the screen's rounded top corners. The registry keeps
// its own full-bleed layout and renders without the band. Inicio never waits behind the loading screen:
// it draws its own loading state.
export default function PokedexLayout({ children }: { children: ReactNode }) {
  useLoadPokedex()
  const { isLoading } = usePokedexData()
  const pathname = usePathname() ?? ""
  const bare = pathname === REGISTRO || pathname.startsWith(`${REGISTRO}/`)

  return (
    <div className="pk-app flex h-full flex-col overflow-hidden bg-pk-band font-pk text-pk-tx-1 antialiased">
      <LiveReadingProvider>
        {bare ? (
          <div className="min-h-0 flex-1 overflow-hidden bg-pk-gr-0">{children}</div>
        ) : (
          <>
            <PokedexBand />
            <div className="pk-screen min-h-0 flex-1 overflow-hidden rounded-t-[10px] bg-pk-gr-0">
              {isLoading && pathname !== HOME ? <LoadingScreen /> : children}
            </div>
          </>
        )}
      </LiveReadingProvider>
    </div>
  )
}
