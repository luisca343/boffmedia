import type { HytaleWorldRequestDto } from '@boffmedia/shared';
import type { HytaleSampleGrid } from '../worldgen/evaluator.mjs';
import { hytaleClient } from './client';

const abortError = () => new DOMException('Cancelled', 'AbortError');
const CACHE_BUDGET = 32 * 1024 * 1024;
const cost = (tile: HytaleSampleGrid) => tile.biome.byteLength + tile.surfaceY.byteLength + tile.fluid.byteLength + (tile.groundColor?.byteLength||0)+(tile.fluidColor?.byteLength||0)+(tile.fluidDepth?.byteLength||0)+(tile.fluidOpaque?.byteLength||0)+(tile.treeY?.byteLength||0)+(tile.treeColor?.byteLength||0)+JSON.stringify(tile.palette).length*2;
// Preserve explored areas across seed changes and tool remounts without retaining workers.
const cache = new Map<string,HytaleSampleGrid>();
let bytes = 0;
function remember(key:string,tile:HytaleSampleGrid){
  const old=cache.get(key);if(old)bytes-=cost(old);
  cache.delete(key);cache.set(key,tile);bytes+=cost(tile);
  while(bytes>CACHE_BUDGET||cache.size>512){const first=cache.keys().next().value!;bytes-=cost(cache.get(first)!);cache.delete(first);}
}

/** The shared pool schedules work; each map retains a bounded LRU of raw grids. */
export class HytaleTileSource {
  private disposed = false;
  private readonly controllers = new Set<AbortController>();
  constructor(private readonly world: HytaleWorldRequestDto) {}
  private key(tileX:number,tileZ:number,step:number,samples:number,preview:boolean){return `${this.world.engine}:${this.world.seed}:${tileX}:${tileZ}:${step}:${samples}:${preview}`;}
  private cached(tileX:number,tileZ:number,step:number,samples:16|32|64,preview:boolean):HytaleSampleGrid|undefined{
    const key=this.key(tileX,tileZ,step,samples,preview),existing=cache.get(key);
    if(existing){cache.delete(key);cache.set(key,existing);return existing;}
    if(samples!==32)return;
    // A zoom-in preview (or a max-zoom detail tile) is an exact quadrant of
    // the previous 64-sample grid. Reuse it instead of running worldgen again.
    const parent=cache.get(this.key(Math.floor(tileX/2),Math.floor(tileZ/2),step,64,false));
    if(!parent)return;
    const x0=tileX*samples*step,z0=tileZ*samples*step,dx=(x0-parent.x0)/step,dz=(z0-parent.z0)/step,side=samples+2;
    const crop=<T extends Uint8Array<ArrayBuffer>|Uint16Array<ArrayBuffer>|Int32Array<ArrayBuffer>|Uint32Array<ArrayBuffer>>(data:T):T=>{
      const out=data.slice(0,side*side) as T;
      for(let row=0;row<side;row++){const start=(row+dz)*(parent.samples+2)+dx;out.set(data.subarray(start,start+side),row*side);}
      return out;
    };
    const tile={...parent,x0,z0,samples,detail:preview?'preview' as const:'full' as const,biome:crop(parent.biome),surfaceY:crop(parent.surfaceY),fluid:crop(parent.fluid),groundColor:parent.groundColor&&crop(parent.groundColor),fluidColor:parent.fluidColor&&crop(parent.fluidColor),fluidDepth:parent.fluidDepth&&crop(parent.fluidDepth),fluidOpaque:parent.fluidOpaque&&crop(parent.fluidOpaque),treeY:parent.treeY&&crop(parent.treeY),treeColor:parent.treeColor&&crop(parent.treeColor)};
    remember(key,tile);return tile;
  }
  peek(tileX:number,tileZ:number,step:number,samples:16|32|64):HytaleSampleGrid|undefined{return this.cached(tileX,tileZ,step,samples,false);}

  async load(tileX: number, tileZ: number, step: number, signal: AbortSignal, samples: 16 | 32 | 64 = 64, preview = false, onProgress?: (grid: HytaleSampleGrid) => void): Promise<HytaleSampleGrid> {
    if (this.disposed || signal.aborted) throw abortError();
    const key = this.key(tileX,tileZ,step,samples,preview);
    const cached = this.cached(tileX,tileZ,step,samples,preview);
    if (cached) return cached;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    this.controllers.add(controller);
    try {
      const tile = await hytaleClient.tile({ ...this.world, tileX, tileZ, samples, step }, controller.signal, preview, onProgress);
      if (this.disposed || controller.signal.aborted) throw abortError();
      remember(key,tile);
      return tile;
    } finally { signal.removeEventListener('abort', cancel); this.controllers.delete(controller); }
  }
  dispose(): void {
    this.disposed = true;
    for (const controller of this.controllers) controller.abort();
    this.controllers.clear();
  }
}
