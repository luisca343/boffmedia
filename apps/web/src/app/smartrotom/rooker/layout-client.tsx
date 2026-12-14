"use client"

import { Suspense, useEffect, type ReactNode } from "react"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { RookerQueryProvider } from "./_components/RookerQueryProvider"
import { RookerShell } from "./_components/RookerShell"
import { ToastHost } from "./_components/ui"
import { useDisplaySync } from "./_hooks/useDisplaySync"
import { hydrateDisplay, useDisplayStore } from "./_stores/displayStore"

/**
 * Pantalla on the account (signed in). It needs the query client and the reader's profile, so
 * it cannot live in the layout body: that sits ABOVE `RookerQueryProvider`.
 */
function DisplaySync({ inGame }: { inGame: boolean }) {
  useDisplaySync(inGame)
  return null
}

/**
 * Rooker's scope root. Every `rk-*` token resolves off `.rk-app`, which is also the
 * `rk` size container the shell reads (rkq-* variants): the layout follows the box
 * Rooker is drawn in, the Minecraft window included.
 *
 * Five static attributes carry the reader's look: `data-style` and `data-ink`,
 * `data-density` and `data-rx` come from the display store, `data-theme` from the
 * platform picker (light or dark) — an app never owns that one.
 *
 * The height is pinned explicitly (viewport minus the 3rem Rotom nav) rather than
 * chained up through AppWrapper's flex tree, the same way Taxi, PC and Starbank root
 * themselves: a size container needs a resolved height, and the columns are
 * `overflow-y: auto` children that would collapse without one. In game that is
 * exactly 854x432.
 *
 * `useSearchParams` (the reading pane lives in `?p=`) needs a Suspense boundary, so
 * the shell sits inside one.
 */
export default function RookerLayout({ children }: { children: ReactNode }) {
  const mode = useRotomMode()
  const display = useDisplayStore()
  const inGame = useIsMinecraft()

  const manifest = useSpriteManifestStore((s) => s.manifest)
  const fetchManifest = useSpriteManifestStore((s) => s.fetchManifest)
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const fetchAllPokemon = usePokemonStore((s) => s.fetchAllPokemon)

  // Preferences live in localStorage, which does not exist during SSR.
  useEffect(() => {
    hydrateDisplay(inGame)
  }, [inGame])

  // Two app-wide datasets: the manifest resolves every capture sprite and Vitrina tile,
  // and the species list turns a `pokemonId` into a name. Both fetched once here rather
  // than by each of the hundreds of sprites individually.
  useEffect(() => {
    if (!manifest) void fetchManifest()
  }, [manifest, fetchManifest])

  useEffect(() => {
    if (allPokemon.length === 0) void fetchAllPokemon()
  }, [allPokemon.length, fetchAllPokemon])

  return (
    <RookerQueryProvider>
      <DisplaySync inGame={inGame} />
      <div
        className="rk-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-rk-bg font-rk text-rk-fg antialiased"
        data-style={display.style}
        data-theme={mode}
        data-ink={display.ink}
        data-density={display.density}
        data-rx={display.reactions}
      >
        <Suspense fallback={null}>
          <RookerShell>{children}</RookerShell>
        </Suspense>
        <ToastHost />
      </div>
    </RookerQueryProvider>
  )
}
