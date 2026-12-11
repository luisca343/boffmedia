import { useRotomRequest } from "../useRotomRequest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"

export function useGetPokemonByMove(name: string) {
  const { data, error, statusCode, isLoading, refetch, setData } = useRotomRequest(PokemonService.getPokemonByMove, name)

  return {
    pokemon: data,
    error,
    /** HTTP status of the failed read: 404 = the API does not know that name, anything else is a failed load. */
    statusCode,
    isLoading,
    refetch,
    setPokemon: setData,
  }
}

