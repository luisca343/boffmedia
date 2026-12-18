import { expect, it } from "vitest"
import { gameArtwork } from "./gameArtwork"

it("recognizes Wingull across local and imported versions", () => {
  const match = gameArtwork({
    gameType: "minecraft",
    slug: "local-1",
    name: "Pixelmon Wingull 2 - Pruebas 1.16.5",
  })
  expect(match).toBe(gameArtwork({ gameType: "minecraft", slug: "wingull-2", name: "Server" }))
  expect(match.icon).toBeTruthy()
  expect(match.banner).not.toEqual(match.icon)
})

it("keeps the game type authoritative for unrelated games", () => {
  const banners = new Set<string>()
  for (const gameType of ["minecraft", "emulator", "zomboid", "stardew"] as const) {
    const art = gameArtwork({ gameType, slug: "pack", name: "[QA P3] Vanilla public pack" })
    expect(art.banner).toBeTruthy()
    expect(art.icon || art.glyph).toBeTruthy()
    banners.add(art.banner)
  }
  expect(banners.size).toBe(4)
  expect(gameArtwork({ gameType: "emulator", slug: "wingull", name: "Wingull" }).glyph).toBe("gamepad2")
})
