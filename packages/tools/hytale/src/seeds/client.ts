import { CLIENT_ENGINES } from './engines.generated';
import { HytalePool } from './pool';
import type { HytaleSampleGrid } from '../worldgen/evaluator.mjs';
import type { HytaleWorldRequestDto, HytaleTileRequestDto, HytalePointRequestDto, HytaleWorldDto } from '@boffmedia/shared';

let pool: HytalePool | null = null;
let focus={x:0,z:0};
const worlds=new Map<string,HytaleWorldDto>();
function localPool() { if (!pool || pool.isDisposed) { pool = new HytalePool();pool.setFocus(focus.x,focus.z); } return pool; }
/** Local data-source boundary; no generation API calls. */
export const hytaleClient = {
  engines: async (_signal?: AbortSignal) => [...CLIENT_ENGINES],
  world: async (request: HytaleWorldRequestDto, signal?: AbortSignal) => {
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    const key=`${request.engine}:${request.seed}`,cached=worlds.get(key);
    if(cached)return cached;
    const world=await localPool().world(request,signal);worlds.set(key,world);
    while(worlds.size>16)worlds.delete(worlds.keys().next().value!);
    return world;
  },
  tile: (request: HytaleTileRequestDto, signal?: AbortSignal, preview = false, onProgress?: (grid: HytaleSampleGrid) => void) => localPool().tile(request, signal, preview, onProgress),
  page: (request: HytaleTileRequestDto, signal: AbortSignal, preview: boolean, trees: boolean, onTerrain: (grid: HytaleSampleGrid) => void, terrain?: HytaleSampleGrid) => localPool().page(request, signal, preview, trees, onTerrain, terrain),
  inspect: (request: HytalePointRequestDto, signal?: AbortSignal) => localPool().inspect(request, signal),
  focus: (x: number, z: number) => {focus={x,z};pool?.setFocus(x,z);},
  dispose: () => { pool?.dispose(); pool = null; },
};
