import type { StaticImageData } from "next/image"
import boletin from "./_art/terrain-boletin.webp"
import garaje from "./_art/terrain-garaje.webp"
import garajePort from "./_art/terrain-garaje-port.webp"
import day from "./_art/terrain-gps-day.webp"
import dayPort from "./_art/terrain-gps-day-port.webp"
import night from "./_art/terrain-gps-night.webp"
import nightPort from "./_art/terrain-gps-night-port.webp"

/** The colours of a map. The roads, names and pins are the same drawing in all of them. */
export type MapSkin = "garaje" | "gps-day" | "gps-night" | "boletin"

export type TerrainPicture = { image: StaticImageData; minX: number; minZ: number; maxX: number; maxZ: number; fromScale: number }

/**
 * The relief of the Teras world, drawn from its height map in the colours of each skin. The second picture is the
 * country around Puerto Wingull in more detail, for the skins that go down to street level. Both belong to one world: see `isTerasWorld`.
 */
const relief = (world: StaticImageData, port?: StaticImageData): readonly TerrainPicture[] => [
  { image: world, minX: -6100, minZ: -6560, maxX: 6100, maxZ: 6100, fromScale: 0 },
  ...(port ? [{ image: port, minX: -900, minZ: -2100, maxX: 2700, maxZ: 300, fromScale: 0.24 }] : []),
]

export const TERRAIN: Record<MapSkin, readonly TerrainPicture[]> = {
  garaje: relief(garaje, garajePort),
  "gps-day": relief(day, dayPort),
  "gps-night": relief(night, nightPort),
  boletin: relief(boletin),
}
