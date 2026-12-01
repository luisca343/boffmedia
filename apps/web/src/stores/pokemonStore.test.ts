import { beforeEach, describe, expect, it, vi } from "vitest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import type { ApiResponse } from "@/services/http/core"
import type { PokedexData } from "@/types/pokedex"
import { usePokemonStore } from "./pokemonStore"

vi.mock("@/services/api/smartrotom/pokemonService", () => ({
  PokemonService: { getDetailedPokedexStatus: vi.fn() },
}))

const pokedex = (pokemon: string): PokedexData => ({
  seenPokemon: [pokemon], caughtPokemon: [pokemon], shinyPokemon: [], totalPokemon: 1,
  seenCount: 1, caughtCount: 1, shinyCount: 0, missingSeenPokemon: 0, missingCaughtPokemon: 0,
  missingSeenForms: 0, missingCaughtForms: 0,
})
const found = (data: PokedexData): ApiResponse<PokedexData> => ({ success: true, statusCode: 200, data })
const failed = { success: false, statusCode: 503, userMessage: "Unavailable" }

describe("Pokédex cache", () => {
  const load = vi.mocked(PokemonService.getDetailedPokedexStatus)

  beforeEach(() => {
    load.mockReset()
    usePokemonStore.setState({
      currentPokedexUuid: null, pokedexData: null, pokedexFetchedAt: null,
      pokedexError: null, isLoading: false, fetchingPokedex: false,
    })
  })

  it("preserves the same player's cache after a failed revalidation", async () => {
    const cached = pokedex("25:base")
    load.mockResolvedValueOnce(found(cached)).mockResolvedValueOnce(failed)
    const { getPokedexData, invalidatePokedex } = usePokemonStore.getState()

    await expect(getPokedexData("alice")).resolves.toEqual(cached)
    invalidatePokedex()
    await expect(getPokedexData("alice")).rejects.toThrow("Unavailable")
    expect(usePokemonStore.getState()).toMatchObject({ pokedexData: cached, fetchingPokedex: false })
    expect(load).toHaveBeenCalledTimes(2)
  })

  it("clears the previous player's data even when the next API request fails", async () => {
    load.mockResolvedValueOnce(found(pokedex("25:base"))).mockResolvedValueOnce(failed)
    const { getPokedexData } = usePokemonStore.getState()

    await getPokedexData("alice")
    const nextPlayer = getPokedexData("bob")
    expect(usePokemonStore.getState()).toMatchObject({ currentPokedexUuid: "bob", pokedexData: null })
    await expect(nextPlayer).rejects.toThrow("Unavailable")
    expect(usePokemonStore.getState().pokedexData).toBeNull()
  })

  it("shares a pending request and loads the next player after it settles", async () => {
    const alice = pokedex("25:base")
    const bob = pokedex("1:base")
    let finish: (result: ApiResponse<PokedexData>) => void = () => {}
    load.mockReturnValueOnce(new Promise((resolve) => { finish = resolve })).mockResolvedValueOnce(found(bob))
    const { getPokedexData } = usePokemonStore.getState()

    const requests = [getPokedexData("alice"), getPokedexData("alice"), getPokedexData("bob")]
    expect(load.mock.calls).toEqual([["alice"]])
    finish(found(alice))
    await expect(Promise.all(requests)).resolves.toEqual([alice, alice, bob])
    expect(load.mock.calls).toEqual([["alice"], ["bob"]])
  })
})
