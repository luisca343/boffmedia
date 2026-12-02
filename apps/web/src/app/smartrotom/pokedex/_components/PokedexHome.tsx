"use client"

import { useMemo } from "react"
import { useRotomRequestGated } from "@/hooks/useRotomRequest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { Registry } from "@/types/pokedex"
import { accentStyle, resolveAccent } from "../_utils/typeAccent"
import { byRarity } from "../_utils/spawnRarity"
import { captureStreak, registriesWindow, weekActivity, type RegistryRow } from "../_utils/captureLog"
import { useTypeAccent } from "../_hooks/useTypeAccent"
import { useLiveSpawns } from "../_hooks/useLiveSpawns"
import { useDexBreakdown } from "../_hooks/useDexBreakdown"
import { formTypes } from "../_hooks/useCatalogue"
import { DexChromeStyles } from "./DexChromeStyles"
import { DexHomeStyles } from "./DexHomeStyles"
import { HubSidebar } from "./HubSidebar"
import { HubTopbar } from "./HubTopbar"
import { SpawnRadar } from "./SpawnRadar"
import { DexCollection } from "./DexCollection"
import { CaptureTimeline } from "./CaptureTimeline"
import { StreakCard } from "./StreakCard"
import { GoalsCard } from "./GoalsCard"

/**
 * Pokédex home. There is no "current Pokémon" here, so the page accent
 * (`--pk-accent`, which the sidebar reads too) follows the primary type of the
 * rarest live spawn — and falls back to the Pokédex orange when nothing spawns.
 */
export function PokedexHome() {
  const uuid = useRotomUuid()
  const { status } = useBoffSession()
  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  const live = useLiveSpawns()
  const { breakdown } = useDexBreakdown()
  const pokemonByDex = usePokemonStore((state) => state.pokemonByDex)
  // One registries read for the timeline, the streak and the goals.
  // Last 90 days, capped at 500 rows: enough for exact week totals and the streak.
  const window = useMemo(() => registriesWindow(), [])
  const registriesReq = useRotomRequestGated<Registry[]>(Boolean(uuid), PokemonService.getPokedexRegistries, uuid, window)
  const registries = registriesReq.data as RegistryRow[] | undefined
  const registriesLoading = !signedOut && (status === "loading" || registriesReq.isLoading)

  const spawns = useMemo(() => (live.feed.state === "ready" ? [...live.feed.spawns].sort(byRarity) : []), [live.feed])
  const spotlight = spawns[0]
  const spotlightTypes = spotlight ? formTypes(pokemonByDex[spotlight.dex], spotlight.form || "base") : []
  const accent = useTypeAccent(resolveAccent(spotlightTypes))

  const { week, streak } = useMemo(() => {
    const rows = registries ?? []
    return { week: weekActivity(rows), streak: captureStreak(rows).days }
  }, [registries])

  return (
    <div className="dex-scope dex-accent-root flex h-full" style={accentStyle(accent)}>
      <DexChromeStyles />
      <DexHomeStyles />
      <HubSidebar />

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[100rem] flex-col gap-6 p-4 sm:p-6">
          <HubTopbar onRefresh={() => void registriesReq.refetch()} />

          <SpawnRadar
            feed={live.feed}
            spawns={spawns}
            spotlightTypes={spotlightTypes}
            spot={live.spot}
            nextAt={live.nextAt}
            busy={live.busy}
            onRefresh={() => void live.refresh()}
          />

          <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)] xl:gap-6">
            <DexCollection breakdown={breakdown} />
            <div className="flex min-w-0 flex-col gap-4">
              <CaptureTimeline registries={registries} loading={registriesLoading} signedOut={signedOut} />
              <StreakCard registries={registries} loading={registriesLoading} signedOut={signedOut} />
              <GoalsCard breakdown={breakdown} week={week} streak={streak} />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
