import { describe, expect, it } from 'vitest';
import { inflateSync, strFromU8 } from 'fflate';
import { CLIENT_ENGINES } from '../seeds/engines.generated';
import { KERNEL_LOADERS } from '../seeds/kernel-loaders.generated';
import { loadEngineBytes } from '../seeds/engine-source';
import native from './__fixtures__/trees-0.7.2.json';

describe('V1 tree prefabs against the native collector and paste implementation', () => {
  it('preserves positions, variants, rotations, overlap removals and canopy materials across eight seeds', async () => {
    const engine = CLIENT_ENGINES[0], kernel = await KERNEL_LOADERS[engine.kernelHash]();
    expect(engine.serverHash).toBe(native.engine.serverHash);
    expect(engine.assetsHash).toBe(native.engine.assetsHash);
    const evaluator = kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(engine)))));
    const trees = evaluator.trees!;
    expect(trees.biomes).toHaveLength(138);
    let checked = 0;
    for (const seed of new Set(native.fixtures.map(fixture => fixture.seed))) {
      const world = evaluator.forSeed(seed);
      expect(world.metadata(engine.id).coverage).toContain('trees');
      for (const fixture of native.fixtures.filter(fixture => fixture.seed === seed)) {
        const positions = trees.candidates(world, fixture.chunkX, fixture.chunkZ);
        expect(positions.map(({ x, y, z, rotation, path }) => ({ x, y, z, rotation, path }))).toEqual(fixture.positions);
        const canopy = trees.project(world, fixture.chunkX, fixture.chunkZ, positions);
        expect(Array.from(canopy.heights)).toEqual(fixture.heights);
        expect(Array.from(canopy.blocks)).toEqual(fixture.blocks);
        checked++;
      }
    }
    expect(checked).toBe(128);
  }, 60000);
  it('adds optional canopy grids at close zoom while preserving base terrain and coarse previews', async () => {
    const engine = CLIENT_ENGINES[0], kernel = await KERNEL_LOADERS[engine.kernelHash]();
    const evaluator = kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(engine)))));
    const world = evaluator.forSeed('12345'), query = { tileX: -20, tileZ: 0, samples: 16 as const, step: 1 };
    const detail = world.tile(engine.id, query), preview = world.tile(engine.id, query, { preview: true });
    expect(detail.treeY?.some((height, i) => height > detail.surfaceY[i])).toBe(true);
    expect(detail.treeColor).toHaveLength(detail.surfaceY.length);
    expect(preview.treeY).toBeUndefined();
    expect(world.tile(engine.id, { ...query, step: 8 }).treeY).toBeUndefined();
  }, 30000);
  it('streams exact terrain and progressively decorated snapshots without changing the completed grid',async()=>{
    const engine=CLIENT_ENGINES[0],kernel=await KERNEL_LOADERS[engine.kernelHash]();
    const evaluator=kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(engine)))));
    const world=evaluator.forSeed('12345'),query={tileX:-20,tileZ:0,samples:16 as const,step:1};
    const iterator=world.tileSteps!(engine.id,query),progress:number[]=[];let completed;
    while(true){const next=iterator.next();if(next.done){completed=next.value;break;}if(next.value){progress.push(next.value.treeProgress!);if(progress.length===1){expect(next.value.treeY?.every(y=>y===-1)).toBe(true);expect(next.value.surfaceY).toHaveLength(18*18);}}}
    expect(progress[0]).toBe(0);expect(progress.at(-1)).toBe(1);expect(progress.some(p=>p>0&&p<1)).toBe(true);
    expect(progress).toEqual([...progress].sort((a,b)=>a-b));
    const direct=evaluator.forSeed('12345').tile(engine.id,query);
    expect(completed).toEqual(direct);
  },30000);
});
