/**
 * Lugar: a spot in the game world attached to a trino. Pure helpers, no React.
 *
 * The game reports a dimension as its id (`minecraft:overworld`); the cards show a label, and
 * any dimension the app does not know (a modded one) reads as «Otra dimensión» rather than as
 * a raw id.
 */

export interface RookerPlace {
  name?: string
  dimension: string
  x: number
  y: number
  z: number
}

export type DimensionKey = "overworld" | "nether" | "end" | "unknown"

/** The longest name a player may give a place; mirrors the API's `PlaceDto`. */
export const PLACE_NAME_MAX = 40

export function dimensionKey(id: string): DimensionKey {
  switch (id) {
    case "minecraft:overworld":
      return "overworld"
    case "minecraft:the_nether":
      return "nether"
    case "minecraft:the_end":
      return "end"
    default:
      return "unknown"
  }
}

/** Block coordinates as the game shows them: whole numbers, floored (so -0.5 is block -1). */
export function blockCoords(pos: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  return { x: Math.floor(pos.x), y: Math.floor(pos.y), z: Math.floor(pos.z) }
}

/** `x y z`, the order the game's F3 screen and `/tp` use; what the card shows and the button copies. */
export function coordsText(place: Pick<RookerPlace, "x" | "y" | "z">): string {
  return `${place.x} ${place.y} ${place.z}`
}
