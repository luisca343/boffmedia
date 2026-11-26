export const PAGE_SIZE = 64;
export interface WorldBounds { x0: number; z0: number; x1: number; z1: number; }
export interface PageSpec { key: string; tileX: number; tileZ: number; step: number; preview: boolean; }
export interface RenderPlan { pages: PageSpec[]; overview: boolean; }
export const spanOf = (spec: PageSpec) => PAGE_SIZE * spec.step;
export const boundsOf = (spec: PageSpec): WorldBounds => ({ x0: spec.tileX * spanOf(spec), z0: spec.tileZ * spanOf(spec), x1: (spec.tileX + 1) * spanOf(spec), z1: (spec.tileZ + 1) * spanOf(spec) });
export const intersects = (a: WorldBounds, b: WorldBounds) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
/** Keep fractional pixel extents: at zoom -7 a detailed page is half a pixel wide. */
export function screenRect(bounds: WorldBounds, view: WorldBounds, zoom: number): {x:number;y:number;width:number;height:number} {
  const scale=2**zoom;
  return {x:(bounds.x0-view.x0)*scale,y:(bounds.z0-view.z0)*scale,width:(bounds.x1-bounds.x0)*scale,height:(bounds.z1-bounds.z0)*scale};
}

export function renderPlan(bounds: WorldBounds, zoom: number, lowMemory = false): RenderPlan {
  const pages: PageSpec[] = [], detail: PageSpec[] = [];
  const cx = (bounds.x0 + bounds.x1) / 2, cz = (bounds.z0 + bounds.z1) / 2;
  const add = (out: PageSpec[], step: number, preview: boolean) => {
    const span = PAGE_SIZE * step;
    for (let z = Math.floor(bounds.z0 / span); z < Math.ceil(bounds.z1 / span); z++) {
      for (let x = Math.floor(bounds.x0 / span); x < Math.ceil(bounds.x1 / span); x++) {
        // The kernel requires an additional sampling ring within the supported extent.
        if (x * span - step < -2000000 || z * span - step < -2000000 || (x + 1) * span + step > 2000000 || (z + 1) * span + step > 2000000) continue;
        out.push({ key: `${preview ? 'overview' : 'detail'}:${step}:${x}:${z}`, tileX: x, tileZ: z, step, preview });
      }
    }
    out.sort((a, b) => ((a.tileX + .5) * span - cx) ** 2 + ((a.tileZ + .5) * span - cz) ** 2 - ((b.tileX + .5) * span - cx) ** 2 - ((b.tileZ + .5) * span - cz) ** 2);
  };
  // Overview sample spacing is aligned to world powers of two, with bounded screen work.
  let overviewStep = 2 ** Math.max(1, Math.min(10, 1 - Math.floor(zoom)));
  add(pages, overviewStep, true);
  while(pages.length>128&&overviewStep<1024){pages.length=0;overviewStep*=2;add(pages,overviewStep,true);}
  if (zoom >= 0) add(detail, 1, false);
  const budget = lowMemory ? 32 : 128;
  const selected = detail.slice(0, budget);
  // Give each near preview and each near detail comparable priority in the worker pool.
  return { pages: [...pages, ...selected], overview: zoom < 0 || selected.length < detail.length };
}
