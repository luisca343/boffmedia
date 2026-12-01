import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import type { SpriteManifest } from "@/types/Pokemon"
import { useSpriteManifestStore } from "./spriteManifestStore"

vi.mock("@/services/api/smartrotom/pokemonService", () => ({
  PokemonService: { getSpriteManifest: vi.fn(), refreshSpriteManifest: vi.fn() },
}))

const manifest: SpriteManifest = {
  sprites: {},
  count: { total: 0, default: 0, custom: 0 },
  lastUpdated: "2026-01-01T00:00:00Z",
}

describe("sprite manifest", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => {})
    useSpriteManifestStore.setState({ manifest: null, error: null, isLoading: false })
  })

  afterEach(() => vi.restoreAllMocks())

  it("records an HTTP failure and allows a later successful retry", async () => {
    vi.mocked(PokemonService.getSpriteManifest)
      .mockResolvedValueOnce({ success: false, statusCode: 503, userMessage: "No disponible" })
      .mockResolvedValueOnce({ success: true, statusCode: 200, data: manifest })

    await useSpriteManifestStore.getState().fetchManifest()
    expect(useSpriteManifestStore.getState()).toMatchObject({ manifest: null, error: "No disponible", isLoading: false })

    await useSpriteManifestStore.getState().fetchManifest()
    expect(useSpriteManifestStore.getState()).toMatchObject({ manifest, error: null, isLoading: false })
  })

  it("preserves the last valid manifest when a refresh cannot reload it", async () => {
    useSpriteManifestStore.setState({ manifest })
    vi.mocked(PokemonService.refreshSpriteManifest).mockResolvedValue({ success: true, statusCode: 200, data: { count: 1 } })
    vi.mocked(PokemonService.getSpriteManifest).mockRejectedValue(new Error("Connection closed"))

    await expect(useSpriteManifestStore.getState().refreshManifest()).resolves.toBeNull()
    expect(useSpriteManifestStore.getState()).toMatchObject({ manifest, error: "Connection closed", isLoading: false })
  })
})
