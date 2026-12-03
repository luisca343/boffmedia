import { create } from "zustand"
import type { PokedexData } from "@/types/pokedex"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { Pokemon } from "@/types/Pokemon"

interface PokemonState {
  pokedexData: PokedexData | null
  allPokemon: Pokemon[]
  pokemonByDex: Record<number, Pokemon>
  isLoading: boolean
  error: string | null
  pokedexError: string | null
  fetchingPokedex: boolean
  currentPokedexUuid: string | null
  pokedexFetchedAt: number | null
  fetchPokedex: (uuid: string) => Promise<PokedexData | void>
  updatePokedexData: (newData: PokedexData) => void
  invalidatePokedex: () => void
  fetchAllPokemon: () => Promise<void>
  getPokemonByDex: (dex: number) => Promise<Pokemon | undefined>
  getPokedexData: (uuid: string) => Promise<PokedexData | null>
}

// Store pending promises to avoid duplicate fetches
const pendingFetches = new Map<string, Promise<PokedexData | void>>()

// The app can stay open for hours in MCEF, so the snapshot must expire — the dex changes
// server-side and an unbounded cache shows a caught Pokémon as a silhouette forever.
// There is no server push for captures (the mod never emits a socket event on catch —
// only checked in via horus), so this can't be "just long enough to cover the gap between
// pushes". 10 minutes balances staleness against hammering the API every mount; the
// `registro/[[...params]]` route already calls `invalidatePokedex()` right after the mod's
// own capture-reveal flow, and `usePokedexData().refetch()` is the escape hatch for anyone
// who needs fresher data sooner (wired into the pokedex topbar's refresh button).
const POKEDEX_TTL_MS = 10 * 60 * 1000

export const usePokemonStore = create<PokemonState>((set, get) => ({
  console: "PokemonStore initialized",
  pokedexData: null,
  allPokemon: [],
  pokemonByDex: {},
  isLoading: false,
  error: null,
  pokedexError: null,
  fetchingPokedex: false,
  currentPokedexUuid: null,
  pokedexFetchedAt: null,

  fetchPokedex: async (uuid: string) => {
    const { currentPokedexUuid, pokedexData, pokedexFetchedAt } = get()

    if (
      pokedexData &&
      currentPokedexUuid === uuid &&
      pokedexFetchedAt !== null &&
      Date.now() - pokedexFetchedAt < POKEDEX_TTL_MS
    ) {
      return pokedexData
    }

    // If there's already a fetch in progress for this UUID, wait for it
    const samePlayer = pendingFetches.get(uuid)
    if (samePlayer) return samePlayer

    // If already fetching a different UUID, wait for it to complete
    const previousRequest = pendingFetches.values().next().value
    if (previousRequest) {
      await previousRequest.catch(() => undefined)
      return get().fetchPokedex(uuid)
    }
    
    const fetchPromise = PokemonService.getDetailedPokedexStatus(uuid)
      .then(response => {
        // An HTTP error resolves to `{ success: false }` with no data; writing it through
        // would blank a dex that was working.
        if (response.success !== true || !response.data) {
          throw new Error(response.userMessage ?? "Failed to fetch Pokedex data")
        }

        const data = normalizePokedexData(response.data)
        set({
          pokedexData: data,
          isLoading: false,
          fetchingPokedex: false,
          currentPokedexUuid: uuid,
          pokedexFetchedAt: Date.now()
        })
        pendingFetches.delete(uuid)
        return data
      })
      .catch(error => {
        set({
          pokedexError: error instanceof Error ? error.message : "Failed to fetch Pokedex data",
          isLoading: false,
          fetchingPokedex: false,
        })
        pendingFetches.delete(uuid)
        throw error
      })
    
    pendingFetches.set(uuid, fetchPromise)
    set({
      isLoading: true,
      pokedexError: null,
      fetchingPokedex: true,
      currentPokedexUuid: uuid,
      ...(currentPokedexUuid !== uuid && { pokedexData: null, pokedexFetchedAt: null }),
    })
    return fetchPromise
  },

  updatePokedexData: (newData: PokedexData) => {
    set({ pokedexData: normalizePokedexData(newData), pokedexFetchedAt: Date.now() })
  },

  // Marks the snapshot stale without clearing it, so the dex stays on screen until it reloads.
  invalidatePokedex: () => {
    set({ pokedexFetchedAt: null })
  },

  fetchAllPokemon: async () => {
    set({ isLoading: true, error: null })
    try {
      const response = await PokemonService.getPokemon()
      const pokemonList = response.data as Pokemon[]
      const pokemonMap = pokemonList.reduce(
        (acc, pokemon) => {
          acc[pokemon.dex] = pokemon
          return acc
        },
        {} as Record<number, Pokemon>,
      )
      set({
        allPokemon: pokemonList,
        pokemonByDex: pokemonMap,
        isLoading: false,
      })
    } catch (error) {
      set({ error: "Failed to fetch all Pokemon", isLoading: false })
    }
  },

  getPokemonByDex: async (dex: number) => {
    const { pokemonByDex } = get()
    if (pokemonByDex[dex]) {
      return pokemonByDex[dex]
    }
    set({ isLoading: true, error: null })
    try {
      const response = await PokemonService.getPokemonByDex(dex)
      const pokemon = response.data
      set((state) => ({
        pokemonByDex: { ...state.pokemonByDex, [dex]: pokemon as Pokemon },
        isLoading: false,
      }))
      return pokemon
    } catch (error) {
      set({ error: `Failed to fetch Pokemon with dex ${dex}`, isLoading: false })
      return undefined
    }
  },

  getPokedexData: async (uuid: string) => {
    return (await get().fetchPokedex(uuid)) ?? null
  },
}))


// The API keys registries as `${pokemonId}:${formId}` straight from the table, with no base-form
// normalisation (its branch for it is empty), so a base form stored as "" / "none" / "normal"
// arrives as `6:` and never matches the `6:base` the UI asks for. A capture is also a sighting,
// but a registry can carry `caughtAt` without `seenAt`. Normalise both here, once, so every
// screen agrees: base aliases → `base`, lowercase forms, and every caught key is also seen.
const BASE_FORM_ALIASES = new Set(["", "none", "normal", "default"])

export function normalizeDexKey(key: string): string {
  const i = key.indexOf(":")
  const dex = i === -1 ? key : key.slice(0, i)
  const form = (i === -1 ? "" : key.slice(i + 1)).trim().toLowerCase()
  return `${dex}:${BASE_FORM_ALIASES.has(form) ? "base" : form}`
}

export function normalizePokedexData(data: PokedexData): PokedexData {
  const norm = (keys?: string[]) => Array.from(new Set((keys ?? []).map(normalizeDexKey)))
  const caughtPokemon = norm(data.caughtPokemon)
  const shinyPokemon = norm(data.shinyPokemon)
  const seenPokemon = Array.from(new Set([...norm(data.seenPokemon), ...caughtPokemon]))
  return { ...data, seenPokemon, caughtPokemon, shinyPokemon }
}
