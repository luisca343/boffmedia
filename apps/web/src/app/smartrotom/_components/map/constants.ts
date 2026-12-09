/** A point on the world's X/Z plane, in blocks. */
export interface Position {
  x: number
  z: number
}

/**
 * Map zoom, in screen-pixels per world-block. The floor frames the whole world
 * (~13k blocks across); the ceiling stops the grid from turning into wallpaper.
 */
export const MIN_SCALE = 0.035
export const MAX_SCALE = 0.55
export const DEFAULT_SCALE = 0.09

/** One major grid cell, in blocks — also what the scale chip measures. */
export const GRID_CELL_BLOCKS = 500
