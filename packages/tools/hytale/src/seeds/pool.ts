import { wrap, transfer, proxy, type Remote } from 'comlink';
import type { HytaleSampleGrid } from '../worldgen/evaluator.mjs';
import type { HytaleWorkerApi } from './worker';
import { count, diagnostics } from './diagnostics';
import { CLIENT_ENGINES } from './engines.generated';
import { loadEngineBytes } from './engine-source';
import type { HytalePointRequestDto, HytaleTileRequestDto, HytaleWorldRequestDto } from '@boffmedia/shared';

type TileCenter = { x: number; z: number; span: number };
type Job<T> = { id: number; remote?: Remote<HytaleWorkerApi>; engine: string; run: (remote: Remote<HytaleWorkerApi>, id: number) => Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void; signal?: AbortSignal; cancel: () => void; priority: number; band: number; center?: TileCenter; cancelledAt?: number; };
const abortError = () => new DOMException('Cancelled', 'AbortError');
function workerBudget():number {
  const memory=(navigator as Navigator & {deviceMemory?:number}).deviceMemory||8;
  return Math.max(1,Math.min(memory<=2?1:memory<=4?2:4,(navigator.hardwareConcurrency||4)-1));
}

/** Local worker isolates, queued cancellation and nearer-first dispatch. */
export class HytalePool {
  private slots: { worker: Worker; remote: Remote<HytaleWorkerApi>; idle: boolean; engine: string }[] = [];
  private queue: Job<unknown>[] = [];
  private active = new Set<Job<unknown>>();
  private data = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
  private disposed = false;
  private focus = { x: 0, z: 0 };
  private nextId = 0;
  constructor(count = workerBudget()) {
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      const slot = { worker, remote: wrap<HytaleWorkerApi>(worker), idle: true, engine: '' };
      worker.addEventListener('error', () => { for (const job of this.active) job.reject(new Error('Generation worker failed')); this.dispose(); });
      this.slots.push(slot);
    }
  }
  private submit<T>(engine: string, run: (remote: Remote<HytaleWorkerApi>, id: number) => Promise<T>, signal?: AbortSignal, priority = 0, center?: TileCenter, band = 0): Promise<T> {
    if (this.disposed || signal?.aborted) return Promise.reject(abortError());
    return new Promise<T>((resolve, reject) => {
      const job: Job<T> = { id: ++this.nextId, engine, run, resolve, reject, signal, priority, center, band, cancel: () => { this.queue = this.queue.filter(item => item !== job); signal?.removeEventListener('abort', job.cancel); if (job.remote) { job.cancelledAt=performance.now();void job.remote.cancel(job.id).catch(() => {}); } reject(abortError()); } };
      signal?.addEventListener('abort', job.cancel, { once: true });
      this.queue.push(job as Job<unknown>); if(diagnostics())diagnostics()!.counters.maxQueue=Math.max(diagnostics()!.counters.maxQueue||0,this.queue.length); this.queue.sort((a,b) => a.priority - b.priority); this.pump();
    });
  }
  private pump(): void {
    for (const [slotIndex,slot] of this.slots.entries()) {
      if (this.disposed || !slot.idle || !this.queue.length) continue;
      let index=0;
      const first=this.queue[0];
      if(first.center&&first.priority>=0){
        // Nearby tiles share native tree chunks and dense biome lookups. Keep
        // each viewport sector on one isolate when priorities are close; an
        // idle worker can still steal work from any sector.
        const own=this.queue.findIndex(job=>job.engine===first.engine&&job.center&&job.priority<=first.priority+4*Math.max(256,job.center.span)**2&&this.sector(job.center)===slotIndex);
        if(own>=0)index=own;
      }
      const job = this.queue.splice(index,1)[0];
      if (job.signal?.aborted) { job.reject(abortError()); continue; }
      slot.idle = false; this.active.add(job);
      void (async () => {
        try {
          if (slot.engine !== job.engine) {
            const engine = CLIENT_ENGINES.find(engine => engine.id === job.engine);
            if (!engine) throw new Error('Requested engine is unavailable');
            let data = this.data.get(engine.id);
            if (!data) { data = loadEngineBytes(engine); this.data.set(engine.id, data); }
            let bytes: Uint8Array<ArrayBuffer>;
            try { bytes = await data; } catch (error) { this.data.delete(engine.id); throw error; }
            if (this.disposed) throw abortError();
            const copy = bytes.slice().buffer;
            await slot.remote.load(engine.id, engine.kernelHash, transfer(copy, [copy])); slot.engine = engine.id;
          }
          if (job.signal?.aborted || this.disposed) throw abortError();
          job.remote = slot.remote;
          const value = await job.run(slot.remote, job.id);
          if (job.signal?.aborted || this.disposed) throw abortError();
          job.resolve(value);
        } catch (error) { job.reject(error); }
        finally { if(job.cancelledAt&&diagnostics())diagnostics()!.counters.maxCancelMs=Math.max(diagnostics()!.counters.maxCancelMs||0,performance.now()-job.cancelledAt); job.signal?.removeEventListener('abort', job.cancel); this.active.delete(job); slot.idle = true; this.pump(); }
      })();
    }
  }
  private sector(center: TileCenter):number {
    // Stable world-region ownership survives camera moves and zoom changes.
    const x=Math.floor(center.x/256), z=Math.floor(center.z/256);
    return ((Math.imul(x,73856093)^Math.imul(z,19349663))>>>0)%this.slots.length;
  }
  setFocus(x: number, z: number): void {
    this.focus = { x, z };
    for (const job of this.queue) if (job.center) job.priority = job.band + (job.center.x-x)**2 + (job.center.z-z)**2;
    this.queue.sort((a,b) => a.priority-b.priority);
  }
  get isDisposed(): boolean { return this.disposed; }
  world(request: HytaleWorldRequestDto, signal?: AbortSignal) { return this.submit(request.engine, remote => remote.world(request), signal, -1); }
  inspect(request: HytalePointRequestDto, signal?: AbortSignal) { return this.submit(request.engine, remote => remote.inspect(request), signal, -1); }
  tile(request: HytaleTileRequestDto, signal?: AbortSignal, preview = false, onProgress?: (grid: HytaleSampleGrid) => void) {
    const span = request.samples * request.step, dx = (request.tileX + .5) * span - this.focus.x, dz = (request.tileZ + .5) * span - this.focus.z;
    // Show a small neighbourhood first, then interleave nearby full detail
    // with farther previews instead of imposing a viewport-wide barrier.
    const band = preview ? 0 : 4*span*span;
    return this.submit(request.engine, (remote,id) => remote.tile(request,preview,id,onProgress ? proxy(async (grid: HytaleSampleGrid) => {if(!this.disposed&&!signal?.aborted)onProgress(grid);}) : undefined), signal, band + dx*dx + dz*dz, { x: (request.tileX+.5)*span, z: (request.tileZ+.5)*span, span }, band);
  }
  page(request: HytaleTileRequestDto, signal: AbortSignal, preview: boolean, trees: boolean, onTerrain: (grid: HytaleSampleGrid) => void, terrain?: HytaleSampleGrid) {
    const span = request.samples * request.step, x=(request.tileX+.5)*span, z=(request.tileZ+.5)*span;
    const band = preview ? 0 : 4*64*64;
    return this.submit(request.engine, async (remote,id) => {
      const debug = diagnostics();
      if (debug) { debug.pages.push({key:`${request.tileX}:${request.tileZ}:${request.step}`,preview,trees}); if(debug.pages.length>1024)debug.pages.shift(); }
      const result = await remote.page(request,preview,trees,id,proxy(async (grid: HytaleSampleGrid) => {
        if (!this.disposed && !signal.aborted) { count('terrainSnapshots'); count('receivedBytes',[grid.biome,grid.surfaceY,grid.fluid,grid.groundColor,grid.fluidColor,grid.fluidDepth,grid.fluidOpaque].reduce((n,a)=>n+(a?.byteLength||0),0)); onTerrain(grid); }
      }),terrain);
      count('projectionVisits',result.projections); count('projectionMisses',result.projectionMisses);
      if (diagnostics()) diagnostics()!.counters.maxSynchronousMs = Math.max(diagnostics()!.counters.maxSynchronousMs || 0,result.yieldedMs);
      const grid = result.grid || (terrain && result.decoration ? {...terrain,...result.decoration} : undefined);
      if (!grid) throw new Error('Invalid page response');
      count('receivedBytes',(result.decoration?[result.decoration.treeY,result.decoration.treeColor]:[grid.biome,grid.surfaceY,grid.fluid,grid.groundColor,grid.fluidColor,grid.fluidDepth,grid.fluidOpaque,grid.treeY,grid.treeColor]).reduce((n,a)=>n+(a?.byteLength||0),0));
      return grid;
    },signal,band+(x-this.focus.x)**2+(z-this.focus.z)**2,{x,z,span},band);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const job of [...this.queue, ...this.active]) { job.signal?.removeEventListener('abort', job.cancel); job.reject(abortError()); }
    this.queue = []; this.active.clear(); this.data.clear();
    for (const slot of this.slots) slot.worker.terminate(); this.slots = [];
  }
}
