"use client"

import { useCallback, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { useRotomRequestGated } from "@/hooks/useRotomRequest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { Registry } from "@/types/pokedex"
import { accentStyle, resolveAccent } from "../_utils/typeAccent"
import { byRarity } from "../_utils/spawnRarity"
import { captureStreak, registriesWindow, weekActivity, type RegistryRow } from "../_utils/captureLog"
import { speciesLabel } from "../_utils/entryNames"
import { useTypeAccent } from "../_hooks/useTypeAccent"
import { useLiveSpawns } from "../_hooks/useLiveSpawns"
import { useDexBreakdown } from "../_hooks/useDexBreakdown"
import { useDexCounts } from "../_hooks/useDexCounts"
import { formTypes } from "../_hooks/useCatalogue"
import type { PossibleSpawn } from "./PossibleSpawns"
import { DexChromeStyles } from "./DexChromeStyles"
import { DexHomeStyles } from "./DexHomeStyles"
import { DexHero } from "./DexHero"
import { ExploreBand, LandingNav, LiveBand, type RecentCapture } from "./LandingBands"

const SHOWCASE = 5
const RECENT = 14

/**
 * The Pokédex landing: full bleed, no sidebar. A hero with the search and a showcase that cycles
 * through the rarest Pokémon nearby (the page accent follows it), then a band of doorways into
 * every section, then what is happening right now. The personal dashboard (activity, goals) is
 * the Mi Pokédex screen; the living dex is Colección.
 */
export function PokedexHome() {
  const t = useTranslations("pokedex")
  const uuid = useRotomUuid()
  const { status } = useBoffSession()
  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  const live = useLiveSpawns()
  const { breakdown } = useDexBreakdown()
  const counts = useDexCounts()
  const pokemonByDex = usePokemonStore((state) => state.pokemonByDex)
  const window = useMemo(() => registriesWindow(), [])
  const registriesReq = useRotomRequestGated<Registry[]>(Boolean(uuid), PokemonService.getPokedexRegistries, uuid, window)
  const registries = registriesReq.data as RegistryRow[] | undefined

  const spawns = useMemo(() => (live.feed.state === "ready" ? [...live.feed.spawns].sort(byRarity) : []), [live.feed])
  const showcase = spawns.slice(0, SHOWCASE)
  const [index, setIndex] = useState(0)
  const typesOf = useCallback((s: PossibleSpawn) => formTypes(pokemonByDex[s.dex], s.form || "base"), [pokemonByDex])
  const current = showcase[index % Math.max(showcase.length, 1)]
  const accent = useTypeAccent(resolveAccent(current ? typesOf(current) : []))

  const { streak, week, recent } = useMemo(() => {
    const rows = registries ?? []
    const seen = new Set<string>()
    const out: RecentCapture[] = []
    const sorted = rows.filter((r) => r.caughtAt).sort((a, b) => new Date(b.caughtAt).getTime() - new Date(a.caughtAt).getTime())
    for (const r of sorted) {
      const form = r.formId || "base"
      const palette = r.paletteId || "none"
      const key = `${r.pokemonId}:${form}:${palette}`
      if (seen.has(key)) continue
      seen.add(key)
      const species = pokemonByDex[r.pokemonId]?.name ?? r.pokemonName
      out.push({ dex: r.pokemonId, form, palette, key, name: species ? speciesLabel(t, species) : `#${r.pokemonId}`, at: new Date(r.caughtAt).getTime() })
      if (out.length >= RECENT) break
    }
    return { streak: captureStreak(rows).days, week: weekActivity(rows).days, recent: out }
  }, [registries, pokemonByDex, t])

  return (
    <div className="dex-scope dex-accent-root dex-landing h-full overflow-y-auto" style={accentStyle(accent)}>
      <DexChromeStyles />
      <DexHomeStyles />
      <main>
        <div className="dex-hero-wrap">
          <LandingNav />
          <DexHero
            breakdown={breakdown}
            feed={live.feed}
            showcase={showcase}
            index={index}
            onIndex={setIndex}
            typesOf={typesOf}
            onRefresh={() => void registriesReq.refetch()}
            signedOut={signedOut}
          />
        </div>
        <ExploreBand breakdown={breakdown} counts={counts} streak={streak} week={week} spawns={spawns} lastCapture={recent[0]} signedOut={signedOut} />
        <LiveBand feed={live.feed} spawns={spawns} registries={registries} registriesLoading={status === "loading" || registriesReq.isLoading} signedOut={signedOut} />
      </main>
    </div>
  )
}
