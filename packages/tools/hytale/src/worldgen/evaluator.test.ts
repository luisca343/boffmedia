import { describe, expect, it } from 'vitest';
import { inflateSync, strFromU8 } from 'fflate';
import { HytaleEvaluator } from './evaluator.mjs';
import { CLIENT_ENGINES } from '../seeds/engines.generated';
import { loadEngineBytes } from '../seeds/engine-source';
import { KERNEL_LOADERS } from '../seeds/kernel-loaders.generated';
import reference from './__fixtures__/stable-0.7.2.json';

describe('Hytale 0.7.2 seed evaluator against real Java fixtures', () => {
  it('loads the shipped immutable profile and matches reference samples and landmarks', async () => {
    const engine = CLIENT_ENGINES[0];
    expect(engine.serverHash).toBe(reference.engine.serverHash);
    expect(engine.assetsHash).toBe(reference.engine.assetsHash);
    const bytes = await loadEngineBytes(engine);
    // Exercise the frozen production kernel, not just the editable port.
    const kernel = await KERNEL_LOADERS[engine.kernelHash]();
    const evaluator = kernel.HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(bytes))));
    let points = 0;
    for (const fixture of reference.fixtures) {
      const world = evaluator.forSeed(fixture.seed);
      const metadata = world.metadata(fixture.world.engine);
      expect(metadata.spawns).toEqual(fixture.world.spawns);
      expect(metadata.markers).toEqual(fixture.world.markers);
      expect(metadata.effectiveSeed).toBe(fixture.world.effectiveSeed);
      for (const point of fixture.samples) {
        const actual = world.sample(point.x, point.z);
        expect({ biome: actual.biome, zone: actual.zone, surfaceY: actual.surfaceY }).toEqual({ biome: point.biome, zone: point.zone, surfaceY: point.surfaceY });
        expect(actual.heightNoise).toBeCloseTo(point.heightNoise, 11);
        points++;
      }
    }
    expect(points).toBe(248);
    for (const fixture of reference.tiles) {
      const actual = evaluator.forSeed(fixture.seed).tile(engine.id, fixture.query);
      const expected = fixture.reference;
      expect(Array.from(actual.surfaceY)).toEqual(expected.surfaceY);
      expect(Array.from(actual.fluid)).toEqual(expected.fluid);
      expect(Array.from(actual.biome, index => actual.palette[index].id)).toEqual(expected.biome.map(index => expected.palette[index].id));
    }
  }, 30000);
  it('preserves signed seed precision, aliases effective V1 seeds, and fails on invalid inputs', async () => {
    const evaluator = HytaleEvaluator.fromProfile(JSON.parse(strFromU8(inflateSync(await loadEngineBytes(CLIENT_ENGINES[0])))));
    const a = evaluator.forSeed('1'), b = evaluator.forSeed('4294967297');
    expect(a.sample(-33, 32)).toEqual(b.sample(-33, 32));
    expect(evaluator.forSeed('9007199254740993').seed).toBe('9007199254740993');
    expect(() => evaluator.forSeed('9223372036854775808')).toThrow();
    expect(() => evaluator.forSeed('-9223372036854775809')).toThrow();
    expect(() => a.sample(2000001,0)).toThrow();
    // @ts-expect-error Deliberately exercise validation with an unsupported runtime step.
    expect(() => a.tile(CLIENT_ENGINES[0].id,{tileX:0,tileZ:0,samples:16,step:3})).toThrow();
    expect(() => HytaleEvaluator.fromProfile({schema:2})).toThrow();
  });
});
