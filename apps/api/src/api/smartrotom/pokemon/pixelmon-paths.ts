import { join } from 'node:path';
import { publicPath } from '@/config/paths';

// The overlay and registry belong to Wingull. They do not follow a new JAR by filename.
export const overlay = 'smartrotom/packs/datapack';
export const biomes = 'smartrotom/data/biomes';
export const customResources = 'smartrotom/packs/resourcepack';
export const cacheRoot = () => join(process.cwd(), 'var', 'pixelmon');
export function wingullPath(...segments: string[]) {
  return publicPath(overlay, ...segments);
}
