import { expect, it } from 'vitest';
import { inflateSync, strFromU8 } from 'fflate';
import { CLIENT_ENGINES } from './engines.generated';
import { KERNEL_LOADERS } from './kernel-loaders.generated';
import { loadEngineBytes } from './engine-source';

it('executes canonical detail and aligned sparse overviews with every retained kernel',async()=>{
  for(const engine of CLIENT_ENGINES){
    const kernel=await KERNEL_LOADERS[engine.kernelHash]();
    const world=kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(engine))))).forSeed('12345');
    const full=world.tile(engine.id,{tileX:-5,tileZ:0,samples:64,step:1});
    expect({x0:full.x0,z0:full.z0,samples:full.samples,step:full.step}).toEqual({x0:-320,z0:0,samples:64,step:1});
    expect(full.surfaceY[17*66+21]).toBe(world.sample(-300,16).surfaceY);
    expect(full.surfaceY).toHaveLength(66*66);
    if(world.metadata(engine.id).coverage.includes('trees'))expect(full.treeY).toHaveLength(66*66);
    const overview=world.tile(engine.id,{tileX:-3,tileZ:0,samples:32,step:4},{preview:true});
    expect(overview.x0).toBe(-384);expect(overview.samples*overview.step).toBe(128);expect(overview.surfaceY).toHaveLength(34*34);
  }
},60000);
