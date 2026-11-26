import { expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({page:vi.fn()}));
vi.mock('./client',()=>({hytaleClient:mock}));
import { HytaleWorldPageSource } from './world-page-source';

it('retires fully covered previews without retiring partially covered parents or requesting them again',async()=>{
  mock.page.mockImplementation(async req=>({schema:1,engine:req.engine,x0:req.tileX*64*req.step,z0:req.tileZ*64*req.step,samples:64,step:req.step,detail:'full',palette:[],biome:new Uint16Array(4356),surfaceY:new Int32Array(4356),fluid:new Uint8Array(4356)}));
  const source=new HytaleWorldPageSource({engine:'retire-test',seed:'12345'},()=>{},()=>{});
  const overview={key:'overview:2:0:0',tileX:0,tileZ:0,step:2,preview:true};
  const detail=[{key:'detail:1:0:0',tileX:0,tileZ:0,step:1,preview:false},{key:'detail:1:1:0',tileX:1,tileZ:0,step:1,preview:false},{key:'detail:1:0:1',tileX:0,tileZ:1,step:1,preview:false},{key:'detail:1:1:1',tileX:1,tileZ:1,step:1,preview:false}];
  try{
    source.reconcile([overview,...detail.slice(0,3)],false);
    await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(4));
    await vi.waitFor(()=>expect(source.pending(false)).toEqual({overview:0,detail:0}));
    const bounds={x0:0,z0:0,x1:128,z1:128};expect(source.pages(bounds).some(p=>p.spec.preview)).toBe(true);
    source.reconcile([overview,...detail],false);
    await vi.waitFor(()=>expect(mock.page).toHaveBeenCalledTimes(5));
    await vi.waitFor(()=>expect(source.pending(false)).toEqual({overview:0,detail:0}));
    expect(source.pages(bounds)).toHaveLength(4);expect(source.pages(bounds).every(p=>!p.spec.preview)).toBe(true);
    source.reconcile([overview,...detail],false);await new Promise(resolve=>setTimeout(resolve,0));expect(mock.page).toHaveBeenCalledTimes(5);
  }finally{source.dispose();}
});
