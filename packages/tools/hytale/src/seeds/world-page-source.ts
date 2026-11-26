import type { HytaleWorldRequestDto } from '@boffmedia/shared';
import type { HytaleSampleGrid } from '../worldgen/evaluator.mjs';
import { hytaleClient } from './client';
import { count, diagnostics } from './diagnostics';
import { boundsOf, intersects, PAGE_SIZE, type PageSpec, type WorldBounds } from './render-policy';

export interface WorldPage { key: string; spec: PageSpec; grid: HytaleSampleGrid; decorated: boolean; revision: number; }
type Subscriber = { trees: boolean; update: (page: WorldPage) => void; error: () => void; };
interface Flight { controller: AbortController; subscribers: Set<Subscriber>; trees: boolean; }
const cache = new Map<string, WorldPage>();
const flights = new Map<string, Flight>();
const pins = new Map<string, number>();
const BUDGET = 32 * 1024 * 1024;
let bytes = 0, revision = 0;
export function pageBytes(page: WorldPage): number {
  const g = page.grid;
  return [g.biome,g.surfaceY,g.fluid,g.groundColor,g.fluidColor,g.fluidDepth,g.fluidOpaque,g.treeY,g.treeColor].reduce((n, a) => n + (a?.byteLength || 0), 0) + JSON.stringify(g.palette).length * 2;
}
function trim(): void {
  for (const [key, page] of cache) {
    if (bytes <= BUDGET && cache.size <= 1024) break;
    if (pins.has(key)) continue;
    bytes -= pageBytes(page); cache.delete(key); count('dataEvictions');
  }
  if (diagnostics()) diagnostics()!.counters.dataBytes = bytes;
}
function store(page: WorldPage): void {
  const old = cache.get(page.key);
  if (old?.decorated && !page.decorated) return;
  if (old) bytes -= pageBytes(old);
  cache.delete(page.key); cache.set(page.key, page); bytes += pageBytes(page); trim();
}
function touch(key: string): WorldPage | undefined {
  const page = cache.get(key);
  if (page) { cache.delete(key); cache.set(key, page); count('dataHits'); }
  return page;
}
/** Global in-flight ownership is independent of disposable display tiles and zoom. */
function acquire(world: HytaleWorldRequestDto, spec: PageSpec, trees: boolean, subscriber: Subscriber): () => void {
  const key = `${world.engine}:${world.seed}:${spec.key}`, existing = touch(key);
  // Overview pages cover the same world bounds with a quarter as many samples.
  // Dense canonical detail remains 64 samples at step one.
  const sparse = spec.preview && spec.step < 1024;
  const query = { ...world, tileX: spec.tileX, tileZ: spec.tileZ, samples: sparse ? 32 as const : PAGE_SIZE, step: spec.step * (sparse ? 2 : 1) };
  pins.set(key, (pins.get(key) || 0) + 1);
  if (existing) subscriber.update(existing);
  const needsWork = !existing || (!spec.preview && trees && !existing.decorated);
  const flightKey = key;
  if (needsWork) {
    let flight = flights.get(flightKey);
    if (!flight) {
      flight = { controller: new AbortController(), subscribers: new Set(), trees };
      flights.set(flightKey, flight);
      const own = flight;
      // Start after the subscriber has been registered; synchronous cache notifications are safe.
      queueMicrotask(() => {
        if (own.controller.signal.aborted) return;
        count(spec.preview ? 'overviewJobs' : existing ? 'decorationJobs' : 'detailJobs');
        const publish = (grid: HytaleSampleGrid, decorated: boolean) => {
          if (own.controller.signal.aborted) return;
          const page = { key, spec, grid, decorated, revision: ++revision };
          store(page);
          for (const sub of own.subscribers) sub.update(cache.get(key) || page);
          // A tree-off subscriber can keep the terrain half of a running job.
          if(!decorated&&own.trees&&own.subscribers.size&&[...own.subscribers].every(sub=>!sub.trees))own.controller.abort();
        };
        void hytaleClient.page(query, own.controller.signal, spec.preview, trees, grid => publish(grid, false), existing?.grid).then(async grid => {
          if (!spec.preview && !own.trees && !own.controller.signal.aborted && [...own.subscribers].some(sub => sub.trees)) {
            own.trees = true;
            publish(grid, false);
            grid = await hytaleClient.page({ ...world, tileX: spec.tileX, tileZ: spec.tileZ, samples: PAGE_SIZE, step: spec.step }, own.controller.signal, false, true, base => publish(base, false), grid);
          }
          // Historical tree engines also return a completed canopy on their final result.
          publish(grid, !spec.preview && grid.treeY !== undefined && (grid.treeProgress === undefined || grid.treeProgress === 1));
        }).catch((error: unknown) => {
          if (!own.controller.signal.aborted && !(error instanceof DOMException && error.name === 'AbortError')) for (const sub of own.subscribers) sub.error();
        }).finally(() => { if (flights.get(flightKey) === own) flights.delete(flightKey); });
      });
    } else count('inflightHits');
    flight.subscribers.add(subscriber);
  }
  let released = false;
  return () => {
    if (released) return; released = true;
    const n = (pins.get(key) || 1) - 1;
    if (n) pins.set(key, n); else pins.delete(key);
    const flight = flights.get(flightKey);
    if (flight) {
      flight.subscribers.delete(subscriber);
      if (!flight.subscribers.size) { flight.controller.abort(); flights.delete(flightKey); count('cancelledPages'); }
    }
    trim();
  };
}

export class HytaleWorldPageSource {
  private readonly prefix: string;
  private leases = new Map<string, () => void>();
  private disposed = false;
  private needed = new Set<string>();
  private retained = new Map<string, () => void>();
  retain(bounds: WorldBounds): number {
    const visible = this.pages(bounds).filter(page => !page.spec.preview), desired = new Set(visible.map(page=>page.key));
    for(const [key,release] of this.retained)if(!desired.has(key)){release();this.retained.delete(key);}
    for(const page of visible)if(!this.retained.has(page.key)){
      const key=page.key; pins.set(key,(pins.get(key)||0)+1);
      this.retained.set(key,()=>{const n=(pins.get(key)||1)-1;if(n)pins.set(key,n);else pins.delete(key);});
    }
    return visible.length;
  }
  constructor(private readonly world: HytaleWorldRequestDto, private readonly changed: (page?: WorldPage) => void, private readonly failed: () => void) { this.prefix = `${world.engine}:${world.seed}:`; }
  private covered(spec: PageSpec, trees: boolean): boolean {
    const bounds=boundsOf(spec), cells=spec.step**2;
    if(cells>cache.size)return false;
    for(let z=bounds.z0;z<bounds.z1;z+=PAGE_SIZE)for(let x=bounds.x0;x<bounds.x1;x+=PAGE_SIZE){
      const page=cache.get(`${this.prefix}detail:1:${x/PAGE_SIZE}:${z/PAGE_SIZE}`);
      if(!page||(trees&&!page.decorated))return false;
    }
    return true;
  }
  reconcile(specs: PageSpec[], trees: boolean): void {
    if (this.disposed) return;
    specs=specs.filter(spec=>!spec.preview||!this.covered(spec,trees));
    const desired = new Set(specs.map(spec => `${spec.key}:${!spec.preview && trees}`));
    this.needed = new Set(specs.map(spec => this.prefix + spec.key));
    // Keep unchanged world-region subscriptions alive through camera changes.
    for (const spec of specs) {
      const decorated = !spec.preview && trees, leaseKey = `${spec.key}:${decorated}`;
      if (!this.leases.has(leaseKey)) this.leases.set(leaseKey, acquire(this.world, spec, decorated, { trees: decorated, update: page => { if (!this.disposed) this.changed(page); }, error: () => { if (!this.disposed) this.failed(); } }));
    }
    // Subscribe to upgrades before releasing the old variant so its useful
    // terrain generation survives a checkbox/mode change.
    for (const [key, release] of this.leases) if (!desired.has(key)) { release(); this.leases.delete(key); }
    this.changed();
  }
  pages(bounds: WorldBounds): WorldPage[] {
    return [...cache.values()].filter(page => page.key.startsWith(this.prefix) && intersects(boundsOf(page.spec), bounds));
  }
  pending(trees: boolean): { overview: number; detail: number } {
    let overview = 0, detail = 0;
    // Completed pages replace their redundant overview data, not the other way round.
    for(const [key,page] of cache)if(key.startsWith(this.prefix)&&page.spec.preview&&this.covered(page.spec,trees)){
      const leaseKey=`${page.spec.key}:false`,release=this.leases.get(leaseKey);
      bytes-=pageBytes(page);cache.delete(key);
      if(release){release();this.leases.delete(leaseKey);}
      this.needed.delete(key);count('retiredOverviews');
    }
    for (const key of this.needed) {
      const page = cache.get(key);
      if (!page || (!page.spec.preview && trees && !page.decorated)) {
        if (key.includes(':overview:')) overview++; else detail++;
      }
    }
    return { overview, detail };
  }
  retry(): void { for (const release of this.leases.values()) release(); this.leases.clear(); }
  dispose(): void { this.disposed = true; this.retry(); this.needed.clear(); for(const release of this.retained.values())release();this.retained.clear();trim(); }
}
