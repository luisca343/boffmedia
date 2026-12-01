import { useEffect } from "react"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { PokedexStatus } from "@/app/smartrotom/pokedex/dexUtils"
import { usePokedexSockets } from "@/app/smartrotom/pokedex/_hooks/usePokedexSockets"

/** The segment owns loading and socket invalidations for every Pokédex view. */
export function useLoadPokedex() {
  usePokedexSockets()
  const uuid = useRotomUuid()
  const getPokedexData = usePokemonStore((state) => state.getPokedexData)
  const pokedexFetchedAt = usePokemonStore((state) => state.pokedexFetchedAt)

  useEffect(() => {
    if (uuid) void getPokedexData(uuid).catch(() => undefined)
  }, [uuid, getPokedexData, pokedexFetchedAt])
}

export function usePokedexData() {
  const uuid = useRotomUuid()
  const getPokedexData = usePokemonStore((state) => state.getPokedexData)
  const invalidatePokedex = usePokemonStore((state) => state.invalidatePokedex)
  const pokedexData = usePokemonStore((state) => state.currentPokedexUuid === uuid ? state.pokedexData : null)
  const error = usePokemonStore((state) => state.currentPokedexUuid === uuid ? state.pokedexError : null)
  const isLoading = usePokemonStore((state) => Boolean(uuid) && state.fetchingPokedex &&
    (state.currentPokedexUuid !== uuid || !state.pokedexData))

  const refetch = async () => {
    if (!uuid) return

    invalidatePokedex()
    await getPokedexData(uuid).catch(() => undefined)
  }

  const isCaught = (pokemonId: number, form: string): boolean => {
    if (!pokedexData) return false
    return pokedexData.caughtPokemon.includes(`${pokemonId}:${form}`)
  }

  const isSeen = (pokemonId: number, form: string): boolean => {
    if (!pokedexData) return false
    return pokedexData.seenPokemon.includes(`${pokemonId}:${form}`)
  }

  // New function to get Pokémon status
  const getPokemonStatus = (pokemonId: number, form: string): PokedexStatus => {
    if (!pokedexData) return PokedexStatus.UNSEEN
    
    const key = `${pokemonId}:${form}`
    
    if (pokedexData.caughtPokemon.includes(key)) {
      if (pokedexData.shinyPokemon.includes(key)) {
        return PokedexStatus.SHINY
      }
      return PokedexStatus.CAUGHT
    }
    
    if (pokedexData.seenPokemon.includes(key)) {
      return PokedexStatus.SEEN
    }
    
    return PokedexStatus.UNSEEN
  }

  const getVisibility = (pokemonId: number, form: string, hideCaught: boolean, hideSeen: boolean): boolean => {
    const status = getPokemonStatus(pokemonId, form)
    
    if (hideCaught && status === PokedexStatus.CAUGHT) return false
    if (hideSeen && status === PokedexStatus.SEEN) return false
    return true
  }

  return {
    pokedexData,
    isLoading,
    error,
    refetch,
    isCaught,
    isSeen,
    getPokemonStatus,
    getVisibility
  }
}
