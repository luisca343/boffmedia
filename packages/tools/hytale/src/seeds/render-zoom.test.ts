import { describe, expect, it } from 'vitest';
import { boundsOf, renderPlan, screenRect } from './render-policy';
import { coverageOrder } from './coverage';
import type { WorldPage } from './world-page-source';

describe('world-space render policy', () => {
  it('keeps fractional page extents at minimum zoom instead of rounding half the detail to zero pixels',()=>{
    const view={x0:-128,z0:-128,x1:128,z1:128};
    const a=screenRect({x0:-64,z0:0,x1:0,z1:64},view,-7),b=screenRect({x0:0,z0:0,x1:64,z1:64},view,-7);
    expect(a.width).toBe(.5);expect(b.width).toBe(.5);expect(a.x+a.width).toBe(b.x);expect(a.y).toBe(b.y);
  });
  it('keeps detailed generation coordinates and resolution fixed across zoom and negative boundaries', () => {
    const bounds = {x0:-130,z0:-70,x1:130,z1:70};
    const near = renderPlan(bounds,1), other = renderPlan(bounds,2);
    expect(near.pages.filter(p=>!p.preview)).toEqual(other.pages.filter(p=>!p.preview));
    expect(near.pages.filter(p=>!p.preview).every(p=>p.step===1)).toBe(true);
    const page = near.pages.find(p=>!p.preview&&p.tileX===-1&&p.tileZ===-1)!;
    expect(boundsOf(page)).toEqual({x0:-64,z0:-64,x1:0,z1:0});
  });
  it('bounds detail work and uses an overview at continental zoom without producing tiny tree jobs', () => {
    const bounds={x0:-100000,z0:-100000,x1:100000,z1:100000};
    // Viewport-scaled bounds, matching camera area at each zoom.
    const far=renderPlan(bounds,-7);
    expect(far.overview).toBe(true);expect(far.pages.every(p=>p.preview)).toBe(true);
    expect(far.pages.length).toBeLessThan(300);
    const wide={x0:-512,z0:-512,x1:512,z1:512};
    expect(renderPlan(wide,0).pages.filter(p=>!p.preview)).toHaveLength(128);
    expect(renderPlan(wide,0,true).pages.filter(p=>!p.preview)).toHaveLength(32);
    expect(renderPlan(wide,0).overview).toBe(true);
  });
  it('never paints a preview or incomplete canopy above completed decoration, including empty forests', () => {
    const page=(name:string,decorated:boolean,preview:boolean,step:number):WorldPage=>({key:name,decorated,revision:1,spec:{key:name,tileX:0,tileZ:0,step,preview},grid:{step} as WorldPage['grid']});
    const old=page('completed-with-zero-trees',true,false,1),preview=page('new-preview',false,true,4),terrain=page('new-terrain',false,false,1);
    expect(coverageOrder([old,preview,terrain]).map(p=>p.key)).toEqual(['new-preview','new-terrain','completed-with-zero-trees']);
  });
});
