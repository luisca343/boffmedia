import type { ReactNode } from "react"
import ClickableClock from "@/components/smartrotom/ClickableClock"
import { HomeOwner } from "./HomeOwner"

/**
 * The SmartRotom home: wallpaper, the in-game clock and the app grid (children).
 * Everything sits on one left edge (3.5vw, the grid's own inset) so the clock and the
 * first column of apps read as one block, and the grid fills the width instead of
 * floating as an island. The header's bottom space is about twice the grid's row gap,
 * so the clock reads as its own band rather than as row zero of the grid.
 */
export function HomeScreen({ children }: { children: ReactNode }) {
  return (
    <main
      className="relative w-full min-h-screen bg-wingull bg-cover bg-center bg-no-repeat bg-fixed"
      style={{ backgroundImage: "url('/smartrotom/img/wingull.avif')" }}
    >
      <div className="h-[100vh] w-full overflow-auto">
        <header className="flex items-end justify-between gap-8 px-[3.5vw] pt-[4vh] pb-[8vh]">
          <ClickableClock />
          <HomeOwner />
        </header>
        {children}
      </div>
    </main>
  )
}
