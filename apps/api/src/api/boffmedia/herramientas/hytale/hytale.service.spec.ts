import { ConfigService } from '@nestjs/config';
import {
  HytaleService,
  normalizeHytaleSeed,
  validateHytaleExtent,
} from './hytale.service';

const engine = {
  id: 'hytale-0.7.2-v1-test',
  gameVersion: '0.7.2',
  config: 'Default',
  configVersion: 'test',
  schema: 1,
  patchline: 'release',
  provider: 'Hytale',
  chunkSize: 32,
  accuracy: 'terrain-overview',
  maxCoordinate: 2000000,
  structureCategories: ['spawn', 'temple'],
};
describe('Hytale generation boundary', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });
  const service = () =>
    new HytaleService(
      new ConfigService({
        HYTALE_SEED_WORKERS_JSON: JSON.stringify([
          { url: 'http://127.0.0.1:34315', token: 'a'.repeat(64) },
        ]),
      }),
    );
  it('validates signed long seeds and includes the neighbor ring in extent checks', () => {
    expect(normalizeHytaleSeed('09007199254740993')).toBe('9007199254740993');
    expect(() => normalizeHytaleSeed('9223372036854775808')).toThrow();
    expect(() => normalizeHytaleSeed('-9223372036854775809')).toThrow();
    expect(() =>
      validateHytaleExtent({
        engine: engine.id,
        seed: '1',
        tileX: -1,
        tileZ: -1,
        samples: 32,
        step: 16,
      }),
    ).not.toThrow();
    expect(() =>
      validateHytaleExtent({
        engine: engine.id,
        seed: '1',
        tileX: 125000,
        tileZ: 0,
        samples: 32,
        step: 16,
      }),
    ).toThrow();
  });
  it('deduplicates concurrent calls after discovery and caches canonical seeds', async () => {
    global.fetch = jest.fn(
      async (url) =>
        new Response(
          JSON.stringify(
            String(url).endsWith('/engine')
              ? engine
              : {
                  engine: engine.id,
                  seed: '1',
                  effectiveSeed: 1,
                  accuracy: 'terrain-overview',
                  coverage: ['spawn', 'temple'],
                  spawns: [],
                  markers: [],
                },
          ),
          { status: 200 },
        ),
    );
    const instance = service();
    const [a, b] = await Promise.all([
      instance.world({ engine: engine.id, seed: '001' }),
      instance.world({ engine: engine.id, seed: '1' }),
    ]);
    expect(a).toEqual(b);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    await instance.world({ engine: engine.id, seed: '1' });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
  it('never substitutes a missing historical engine and rejects mismatched output', async () => {
    global.fetch = jest.fn(
      async (url) =>
        new Response(
          JSON.stringify(
            String(url).endsWith('/engine')
              ? engine
              : { engine: 'hytale-wrong', seed: '1', spawns: [], markers: [] },
          ),
          { status: 200 },
        ),
    );
    const instance = service();
    await expect(
      instance.world({ engine: 'hytale-old', seed: '1' }),
    ).rejects.toThrow();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    await expect(
      instance.world({ engine: engine.id, seed: '1' }),
    ).rejects.toThrow();
  });
});
