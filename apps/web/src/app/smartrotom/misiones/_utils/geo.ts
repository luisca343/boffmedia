import type { NpcLocation } from "@/types/misiones"

export const OVERWORLD = "minecraft:overworld"

export type Dir = "N" | "NE" | "E" | "SE" | "S" | "SO" | "O" | "NO"
const DIRS: Dir[] = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"]

export interface PlayerPos {
  x: number
  z: number
  dimension?: string
}

/**
 * D28: with the player's dimension known, it must equal the NPC's world; a jar
 * that does not send it is assumed to be in the overworld, so only overworld
 * givers get a distance.
 */
export function sameDimension(playerDim: string | undefined | null, npcWorld: string): boolean {
  return playerDim ? playerDim === npcWorld : npcWorld === OVERWORLD
}

export function worldKey(world: string): "overworld" | "nether" | "end" | null {
  if (world === OVERWORLD) return "overworld"
  if (world === "minecraft:the_nether") return "nether"
  if (world === "minecraft:the_end") return "end"
  return null
}

/** Blocks and 8-point bearing (north = -Z), or null when the NPC is in another dimension. */
export function distanceAndBearing(
  player: PlayerPos,
  loc: Pick<NpcLocation, "x" | "z" | "world">,
): { blocks: number; dir: Dir } | null {
  if (!sameDimension(player.dimension, loc.world)) return null
  const dx = loc.x - player.x
  const dz = loc.z - player.z
  const blocks = Math.round(Math.hypot(dx, dz))
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI
  const index = Math.round(((deg % 360) + 360) % 360 / 45) % 8
  return { blocks, dir: DIRS[index] }
}

/** The closest location in the player's dimension, or null when none is. */
export function nearestLocation<T extends Pick<NpcLocation, "x" | "z" | "world">>(
  player: PlayerPos,
  locations: T[],
): T | null {
  let best: T | null = null
  let bestBlocks = Infinity
  for (const loc of locations) {
    const d = distanceAndBearing(player, loc)
    if (d && d.blocks < bestBlocks) {
      best = loc
      bestBlocks = d.blocks
    }
  }
  return best
}
