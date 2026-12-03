import { afterEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({page:vi.fn()}));
vi.mock('./client',()=>({hytaleClient:mock}));
import { HytaleWorldPageSource } from './world-page-source';
import type { HytaleSampleGrid } from '../worldgen/evaluator.mjs';
const spec={key:'detail:1:0:0',tileX:0,tileZ:0,step:1,preview:false};
const bounds={x0:0,z0:0,x1:64,z1:64};
const sources:HytaleWorldPageSource[]=[];
function source(seed:string){const changed=vi.fn(),error=vi.fn(),s=new HytaleWorldPageSource({engine:'zoom-test',seed},changed,error);sources.push(s);return {s,changed,error};}
function grid():HytaleSampleGrid{return {schema:1,engine:'zoom-test',x0:0,z0:0,samples:64,step:1,detail:'full',palette:[],biome:new Uint16Array(4356),surfaceY:new Int32Array(4356).fill(100),fluid:new Uint8Array(4356)};}
afterEach(()=>{for(const s of sources.splice(0))s.dispose();vi.resetAllMocks();});
describe('canonical page ownership',()=>{
  it('keeps an in-flight terrain job alive when the same map enables trees',async()=>{
    let finish!:(g:HytaleSampleGrid)=>void,signal!:AbortSignal;
    mock.page.mockImplementationOnce((_req,s)=>{signal=s;return new Promise(resolve=>{finish=resolve;});}).mockResolvedValueOnce({...grid(),treeY:new Int32Array(4356).fill(-1),treeColor:new Uint32Array(4356),treeProgress:1});
    const a=source('same-map-upgrade');a.s.reconcile([spec],false);await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(1));
    a.s.reconcile([spec],true);expect(signal.aborted).toBe(false);finish(grid());
    await vi.waitFor(()=>expect(a.s.pending(true).detail).toBe(0));expect(mock.page).toHaveBeenCalledTimes(2);expect(mock.page.mock.calls[1][5]).toBeDefined();
  });
  it('stops unused trees after terrain publication when the same map hides trees mid-job',async()=>{
    let publish!:(g:HytaleSampleGrid)=>void,finish!:(g:HytaleSampleGrid)=>void,signal!:AbortSignal;
    mock.page.mockImplementationOnce((_req,s,_preview,_trees,onTerrain)=>{signal=s;publish=onTerrain;return new Promise(resolve=>{finish=resolve;});});
    const a=source('same-map-downgrade');a.s.reconcile([spec],true);await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(1));
    a.s.reconcile([spec],false);expect(signal.aborted).toBe(false);publish(grid());expect(signal.aborted).toBe(true);
    expect(a.s.pending(false)).toEqual({overview:0,detail:0});finish(grid());
  });
  it('uses sparse overview samples over the same negative-coordinate world extent',async()=>{
    mock.page.mockImplementation(async req=>({...grid(),samples:req.samples,step:req.step,x0:req.tileX*req.samples*req.step,z0:req.tileZ*req.samples*req.step,detail:'preview'}));
    const a=source('sparse'),overview={key:'overview:2:-2:1',tileX:-2,tileZ:1,step:2,preview:true};
    a.s.reconcile([overview],false);await vi.waitFor(()=>expect(a.s.pending(false).overview).toBe(0));
    expect(mock.page.mock.calls[0][0]).toMatchObject({samples:32,step:4,tileX:-2,tileZ:1});
    const page=a.s.pages({x0:-256,z0:128,x1:-128,z1:256})[0];expect(page.grid.x0).toBe(-256);expect(page.grid.z0).toBe(128);expect(page.grid.samples*page.grid.step).toBe(128);
  });
  it('shares one flight, survives one subscriber leaving and reuses completed pages after remount',async()=>{
    let finish!:(g:HytaleSampleGrid)=>void,signal!:AbortSignal;
    mock.page.mockImplementation((_r,s)=>{signal=s;return new Promise(resolve=>{finish=resolve;});});
    const a=source('same'),b=source('same');a.s.reconcile([spec],false);b.s.reconcile([spec],false);
    await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(1));a.s.dispose();expect(signal.aborted).toBe(false);
    finish(grid());await vi.waitFor(()=>expect(b.s.pending(false)).toEqual({overview:0,detail:0}));
    expect(b.s.pages(bounds)).toHaveLength(1);b.s.dispose();
    const c=source('same');c.s.reconcile([spec],false);expect(c.s.pages(bounds)).toHaveLength(1);expect(mock.page).toHaveBeenCalledTimes(1);
  });
  it('adds decoration to existing terrain without regenerating terrain or mistaking zero canopy pixels for missing work',async()=>{
    mock.page.mockResolvedValueOnce(grid());const a=source('upgrade');a.s.reconcile([spec],false);
    await vi.waitFor(()=>expect(a.s.pending(false).detail).toBe(0));
    const base=a.s.pages(bounds)[0].grid;
    mock.page.mockResolvedValueOnce({...base,treeY:new Int32Array(4356).fill(-1),treeColor:new Uint32Array(4356),treeProgress:1});
    a.s.reconcile([spec],true);
    await vi.waitFor(()=>expect(a.s.pending(true).detail).toBe(0));
    expect(mock.page.mock.calls[1][5]).toBe(base);expect(a.s.pages(bounds)[0].decorated).toBe(true);
    a.s.reconcile([spec],false);a.s.reconcile([spec],true);expect(mock.page).toHaveBeenCalledTimes(2);
  });
  it('upgrades a shared terrain flight when another consumer needs trees and rejects stale results after disposal',async()=>{
    let finish!:(g:HytaleSampleGrid)=>void;
    mock.page.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce({...grid(),treeY:new Int32Array(4356).fill(-1),treeColor:new Uint32Array(4356),treeProgress:1});
    const a=source('shared-upgrade'),b=source('shared-upgrade');a.s.reconcile([spec],false);b.s.reconcile([spec],true);
    await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(1));finish(grid());
    await vi.waitFor(()=>expect(b.s.pending(true).detail).toBe(0));expect(mock.page).toHaveBeenCalledTimes(2);expect(mock.page.mock.calls[1][5]).toBeDefined();
    const c=source('stale');let late!:(g:HytaleSampleGrid)=>void;mock.page.mockImplementationOnce(()=>new Promise(resolve=>{late=resolve;}));c.s.reconcile([spec],false);
    await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(3));c.s.dispose();c.changed.mockClear();late(grid());await new Promise(resolve=>setTimeout(resolve,0));expect(c.changed).not.toHaveBeenCalled();
    expect(source('different-seed').s.pages(bounds)).toHaveLength(0);
  });
});
