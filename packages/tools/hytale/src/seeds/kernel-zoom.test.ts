import { expect, it } from 'vitest';
import { inflateSync, strFromU8 } from 'fflate';
import { CLIENT_ENGINES } from './engines.generated';
import { KERNEL_LOADERS } from './kernel-loaders.generated';
import { loadEngineBytes } from './engine-source';

it('separates terrain and resumable trees with exactly the same completed page and immutable terrain input',async()=>{
  const engine=CLIENT_ENGINES[0],kernel=await KERNEL_LOADERS[engine.kernelHash]();
  const evaluator=kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(engine)))));
  const world=evaluator.forSeed('12345'),query={tileX:-5,tileZ:0,samples:64 as const,step:1};
  expect(world.supportsSeparatedTrees).toBe(true);
  const terrain=world.tile(engine.id,query,{trees:false});expect(terrain.treeY).toBeUndefined();
  const before=structuredClone(terrain),iterator=world.tileSteps!(engine.id,query,{terrain,trees:true});let yields=0,decorated;
  while(true){const next=iterator.next();if(next.done){decorated=next.value;break;}yields++;}
  expect(yields).toBeGreaterThan(16);expect(terrain).toEqual(before);
  expect(decorated).toEqual(evaluator.forSeed('12345').tile(engine.id,query));
  expect(()=>world.tile(engine.id,{...query,tileZ:1},{terrain})).toThrow('Mismatched terrain page');
},30000);
