import { expose, transfer, releaseProxy } from 'comlink';
import { inflateSync, strFromU8 } from 'fflate';
import type { HytaleEvaluator, HytaleSeededWorld, HytaleSampleGrid } from '../worldgen/evaluator.mjs';
import type { PageRequest, PageResult } from './page-protocol';
import { KERNEL_LOADERS } from './kernel-loaders.generated';
import type { HytaleTileRequestDto, HytaleWorldRequestDto, HytalePointRequestDto } from '@boffmedia/shared';

let evaluator: HytaleEvaluator | null = null;
let loadedEngine = '';
let world: HytaleSeededWorld | null = null;
let activeJob = 0, cancelled = false;
const channel = new MessageChannel();
const yieldTask = () => new Promise<void>(resolve => { channel.port1.onmessage = () => resolve(); channel.port2.postMessage(0); });
function requireWorld(request: HytaleWorldRequestDto): HytaleSeededWorld {
  if (!evaluator || request.engine !== loadedEngine) throw new Error('Requested engine is not loaded');
  if (!world || world.seed !== request.seed) world = evaluator.forSeed(request.seed);
  return world;
}
const api = {
  async load(engine: string, kernelHash: string, bytes: ArrayBuffer) {
    const loadKernel = KERNEL_LOADERS[kernelHash];
    if (!loadKernel) throw new Error('Requested generation kernel is unavailable');
    const { HytaleEvaluator } = await loadKernel();
    const data = inflateSync(new Uint8Array(bytes));
    if (data.byteLength > 32 * 1024 * 1024) throw new Error('Profile exceeds data budget');
    evaluator = HytaleEvaluator.fromProfile(JSON.parse(strFromU8(data)));
    loadedEngine = engine; world = null;
  },
  world(request: HytaleWorldRequestDto) { return requireWorld(request).metadata(request.engine); },
  inspect(request: HytalePointRequestDto) { return requireWorld(request).sample(request.x, request.z); },
  cancel(id: number) { if (activeJob === id) cancelled = true; },
  async page(request: PageRequest, preview: boolean, trees: boolean, jobId: number, onTerrain?: (grid: HytaleSampleGrid) => Promise<void>, terrain?: HytaleSampleGrid): Promise<PageResult> {
    activeJob = jobId; cancelled = false;
    let yieldedMs = 0, projections = 0, sent = false;
    try {
      const seeded = requireWorld(request), reuse = seeded.supportsSeparatedTrees ? terrain : undefined;
      const options = { preview, trees, terrain: reuse }, initialProjections = seeded.projectedChunks || 0;
      let grid: HytaleSampleGrid;
      if (seeded.tileSteps) {
        const iterator = seeded.tileSteps(request.engine, request, options);
        let deadline = performance.now() + 8;
        while (true) {
          if (cancelled) throw new DOMException('Cancelled', 'AbortError');
          const start = performance.now(), next = iterator.next();
          yieldedMs = Math.max(yieldedMs, performance.now() - start);
          if (next.done) { grid = next.value; break; }
          if (next.value) {
            if (next.value.treeProgress === 0 && !sent && !reuse && onTerrain) {
              sent = true;
              // One terrain snapshot, with acknowledgement; no repeated full-grid progress clones.
              const { treeY: _y, treeColor: _c, treeProgress: _p, ...base } = next.value;
              await onTerrain(base);
            } else if ((next.value.treeProgress || 0) > 0) projections++;
          }
          if (performance.now() >= deadline) { await yieldTask(); deadline = performance.now() + 8; }
        }
      } else grid = seeded.tile(request.engine, request, options);
      if (cancelled) throw new DOMException('Cancelled', 'AbortError');
      if (reuse && grid.treeY && grid.treeColor) {
        const decoration = { treeY: grid.treeY, treeColor: grid.treeColor, treeProgress: grid.treeProgress ?? 1 };
        return transfer({ decoration, yieldedMs, projections, projectionMisses:(seeded.projectedChunks||0)-initialProjections }, [decoration.treeY.buffer, decoration.treeColor.buffer]);
      }
      const buffers = [grid.biome.buffer, grid.surfaceY.buffer, grid.fluid.buffer];
      for (const data of [grid.groundColor, grid.fluidColor, grid.fluidDepth, grid.fluidOpaque, grid.treeY, grid.treeColor]) if (data) buffers.push(data.buffer);
      return transfer({ grid, yieldedMs, projections, projectionMisses:(seeded.projectedChunks||0)-initialProjections }, buffers);
    } finally {
      (onTerrain as unknown as { [releaseProxy]?: () => void })?.[releaseProxy]?.();
      activeJob = 0; cancelled = false;
    }
  },
  async tile(request: HytaleTileRequestDto, preview = false, jobId = 0, onProgress?: (grid: HytaleSampleGrid) => Promise<void>) {
    activeJob = jobId; cancelled = false;
    let progress: Promise<void> | undefined, lastProgress = -Infinity;
    try {
      const seeded = requireWorld(request);
      let grid;
      if (seeded.tileSteps) {
        const iterator = seeded.tileSteps(request.engine, request, { preview });
        let deadline = performance.now() + 8;
        while (true) {
          if (cancelled) throw new DOMException('Cancelled', 'AbortError');
          const next = iterator.next();
          if (next.done) { grid = next.value; break; }
          if (next.value && onProgress && performance.now()-lastProgress>=100) {
            // Structured clone snapshots the live buffers; only the final grid
            // transfers ownership. Bound repaint/IPC traffic to ten per second.
            lastProgress=performance.now();progress=onProgress(next.value).catch(() => {});
          }
          if (performance.now() >= deadline) { await yieldTask(); deadline = performance.now() + 8; }
        }
      } else grid = seeded.tile(request.engine, request); // Retained initial kernel.
      const buffers = [grid.biome.buffer, grid.surfaceY.buffer, grid.fluid.buffer];
      for (const data of [grid.groundColor, grid.fluidColor, grid.fluidDepth, grid.fluidOpaque, grid.treeY, grid.treeColor]) if (data) buffers.push(data.buffer);
      return transfer(grid, buffers);
    } finally {
      await progress;
      (onProgress as unknown as { [releaseProxy]?: () => void })?.[releaseProxy]?.();
      activeJob = 0; cancelled = false;
    }
  },
};
export type HytaleWorkerApi = typeof api;
expose(api);
