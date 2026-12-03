export const MAP_TILE_SIZE = 128;

/** CRS.Simple projects latitude=-Z to screen Y=+Z. Never reverse tile Z or rows. */
export function tileGeometry(tileX: number, tileY: number, zoom: number, preview = false) {
  const extent = MAP_TILE_SIZE / 2 ** zoom;
  const samples = (preview ? Math.min(32, extent) : Math.min(64, extent)) as 16 | 32 | 64;
  return { tileX, tileZ: tileY, samples, step: extent / samples, extent };
}
export function sampleIndex(x: number, z: number, tile: { x0: number; z0: number; samples: number; step: number }): number {
  return (Math.floor((z-tile.z0)/tile.step)+1)*(tile.samples+2)+Math.floor((x-tile.x0)/tile.step)+1;
}
