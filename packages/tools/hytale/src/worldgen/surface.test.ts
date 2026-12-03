import {expect,it} from 'vitest';
import {inflateSync,strFromU8} from 'fflate';
import {CLIENT_ENGINES} from '../seeds/engines.generated';
import {KERNEL_LOADERS} from '../seeds/kernel-loaders.generated';
import {loadEngineBytes} from '../seeds/engine-source';
import reference from './__fixtures__/surface-0.7.2.json';
import treeReference from './__fixtures__/surface-with-trees-0.7.2.json';

async function evaluator(id=CLIENT_ENGINES[0].id){
 const engine=CLIENT_ENGINES.find(item=>item.id===id)!,kernel=await KERNEL_LOADERS[engine.kernelHash]();
 return kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(engine)))));
}
it.each([{name:'retained terrain engine',id:'hytale-0.7.2-v1-a7f666f05e20f716',reference},{name:'tree engine',id:CLIENT_ENGINES[0].id,reference:treeReference}])('matches Java top-material, tint and environment rules for $name',async({id,reference:captured})=>{
 const e=await evaluator(id);let count=0;
 for(const fixture of captured.fixtures){
  const world=e.forSeed(fixture.seed);
  for(const point of fixture.samples){
   const p=world.sample(point.x,point.z,true);
   expect({topBlock:p.topBlock,tint:p.tint,environment:p.environment,groundColor:p.groundColor}).toEqual({topBlock:point.topBlock,tint:point.tint,environment:point.environment,groundColor:point.groundColor});
   count++;
  }
 }
 expect(count).toBe(248);
});
it('refines previews without contaminating exact height caches and supports cooperative row sampling',async()=>{
 const e=await evaluator(),world=e.forSeed('12345'),query={tileX:0,tileZ:0,samples:16 as const,step:16 as const};
 const preview=world.tile('test',query,{preview:true});
 const exact=world.tile('test',query);
 expect(preview.detail).toBe('preview');expect(exact.detail).toBe('full');
 expect([...preview.surfaceY]).not.toEqual([...exact.surfaceY]);
 expect(exact).toEqual(e.forSeed('12345').tile('test',query));
 const iterator=world.tileSteps!('test',query);let count=0,next;
 do{next=iterator.next();if(!next.done)count++;}while(!next.done);
 expect(count).toBe(54);expect(next.value).toEqual(exact);
},15000);
it('keeps dense neighbourhood shortcuts identical to exact queries across spawn-biome boundaries',async()=>{
 const e=await evaluator(),query={tileX:-3,tileZ:2,samples:64 as const,step:1 as const};
 const grid=e.forSeed('12345').tile('test',query),reference=e.forSeed('12345');
 for(let row=1;row<=64;row+=7)for(let col=1;col<=64;col+=7){
  const point=reference.sample(grid.x0+col-1,grid.z0+row-1),i=row*66+col;
  expect(grid.surfaceY[i]).toBe(point.surfaceY);
  expect(grid.groundColor![i]).toBe(point.groundColor);
  expect(grid.fluid[i]).toBe(point.fluid);
  expect(grid.fluidColor![i]).toBe(point.fluidColor);
 }
},15000);
