import type { PackSummary } from "../services/types"
import wingull from "../assets/game-banners/wingull.webp"
import minecraft from "../assets/default-art/minecraft.webp"
import pixelmon from "../assets/auth/survival.webp"
import emulator from "../assets/game-banners/emulator.svg"
import stardew from "../assets/game-banners/stardew.webp"
import zomboid from "../assets/game-banners/zomboid.webp"
import stardewCover from "../assets/game-banners/stardew-cover.webp"
import zomboidCover from "../assets/game-banners/zomboid-cover.webp"
import grass from "../assets/game-icons/minecraft.webp"
import ball from "../assets/game-icons/pixelmon.webp"
import island from "../assets/game-icons/wingull.png"

const artwork = {
  minecraft: { banner: minecraft, icon: grass, glyph: "cube", tint: "#254039" },
  pixelmon: { banner: pixelmon, icon: ball, glyph: "cube", tint: "#3d3044" },
  wingull: { banner: wingull, icon: island, glyph: "cube", tint: "#16354c" },
  emulator: { banner: emulator, icon: null, glyph: "gamepad2", tint: "#413961" },
  stardew: { banner: stardew, cover: stardewCover, icon: null, glyph: "sprout", tint: "#345f41" },
  zomboid: { banner: zomboid, cover: zomboidCover, icon: null, glyph: "skull", tint: "#673636" },
} as const

export function gameArtwork(pack: Pick<PackSummary, "gameType" | "slug" | "name">) {
  if (pack.gameType !== "minecraft") return artwork[pack.gameType] ?? artwork.minecraft
  const label = pack.slug + " " + pack.name
  if (/wingull/i.test(label)) return artwork.wingull
  if (/pixelmon/i.test(label)) return artwork.pixelmon
  return artwork.minecraft
}
