import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { SpawnDataService } from './spawn-data.service';
import { PokemonDataService } from './pokemon-data.service';
import { BiomeTagService } from './biome-tag.service';

const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };

const mockPokemonDataService = {
  getSpeciesByNameWithForm: jest.fn(),
  getSpeciesByName: jest.fn(),
};

const mockBiomeTagService = {
  loadBiomeTags: jest.fn().mockResolvedValue(undefined),
  // Categories expand to one stand-in biome so the resolved index is exercised
  // without dragging the real tag files into a unit test.
  resolveBiomeReference: jest.fn((raw: string) =>
    raw.includes(':') ? [raw] : [`minecraft:${raw}`],
  ),
};

const makeSpawnData = (overrides: Partial<any> = {}) => ({
  spawnInfos: [
    {
      typeID: 'pokemon',
      spec: 'species:pikachu',
      rarity: 10,
      condition: { biomes: ['#pixelmon:spawning/forests', 'minecraft:plains'] },
      ...overrides,
    },
  ],
});

describe('SpawnDataService', () => {
  let service: SpawnDataService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPokemonDataService.getSpeciesByName.mockReturnValue({ dex: 25 });
    mockPokemonDataService.getSpeciesByNameWithForm.mockReturnValue({
      gender: 'M',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SpawnDataService,
        { provide: Logger, useValue: mockLogger },
        { provide: PokemonDataService, useValue: mockPokemonDataService },
        { provide: BiomeTagService, useValue: mockBiomeTagService },
      ],
    }).compile();

    service = module.get<SpawnDataService>(SpawnDataService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── loadSpawnData ────────────────────────────────────────────────────────────

  describe('loadSpawnData()', () => {
    it('indexes spawn data after loading', async () => {
      jest
        .spyOn(service as any, 'readJsonFiles')
        .mockResolvedValue([makeSpawnData()]);

      await service.loadSpawnData();

      expect(service.getSpawnByDex(25).length).toBeGreaterThan(0);
      expect(service.getSpawnByPokemon('pikachu_base').length).toBeGreaterThan(
        0,
      );
    });

    it('includes special encounters, skips NPCs and reloads without duplicates', async () => {
      jest
        .spyOn(service as any, 'readJsonFiles')
        .mockImplementation(async () => [
          makeSpawnData({
            spec: 'species:greninja palette:alter form:battle_bond',
          }),
        ]);
      await service.loadSpawnData();
      await service.loadSpawnData();
      const entries = service.getSpawnByPokemon('greninja_battle_bond');
      const folders = entries.map((s) => s.spawnType);
      expect(folders).toEqual(
        expect.arrayContaining(['legendaries', 'megas', 'grass']),
      );
      expect(folders).not.toContain('npcs');
      expect(new Set(folders).size).toBe(entries.length);
      expect(entries.every((s) => s.pokemonPalette === 'alter')).toBe(true);
    });

    it('respects unconditional biome exclusions', async () => {
      jest
        .spyOn(service as any, 'readJsonFiles')
        .mockImplementation(async () => [
          makeSpawnData({
            condition: { biomes: ['teras:pueblo_sakura', 'minecraft:plains'] },
            anticondition: { biomes: ['teras:pueblo_sakura'] },
          }),
        ]);
      await service.loadSpawnData();
      expect(service.getSpawnByBiome('teras:pueblo_sakura') ?? []).toHaveLength(
        0,
      );
      expect(
        service.getSpawnByBiome('minecraft:plains').length,
      ).toBeGreaterThan(0);
    });
  });

  // ─── accessors (state pre-populated by spying on private methods) ─────────────

  describe('accessors after loading', () => {
    beforeEach(async () => {
      jest
        .spyOn(service as any, 'readJsonFiles')
        .mockResolvedValue([makeSpawnData()]);
      await service.loadSpawnData();
    });

    it('getSpawnByPokemon returns spawns for named pokemon', () => {
      const spawns = service.getSpawnByPokemon('pikachu_base');
      expect(spawns.length).toBeGreaterThan(0);
      expect(spawns[0].pokemonName).toBe('pikachu');
    });

    it('getSpawnByPokemon returns empty array for unknown pokemon', () => {
      expect(service.getSpawnByPokemon('mewtwo')).toEqual([]);
    });

    it('getSpawnByDex returns spawns for dex number', () => {
      expect(service.getSpawnByDex(25).length).toBeGreaterThan(0);
    });

    it('getSpawnByDex returns empty array for missing dex', () => {
      expect(service.getSpawnByDex(999)).toEqual([]);
    });

    it('getBiomesByPokemon returns biomes for pikachu_base', () => {
      const biomes = service.getBiomesByPokemon('pikachu_base');
      // The `#pixelmon:spawning/` prefix is stripped on read; literal ids pass through.
      expect(biomes).toContain('forests');
      expect(biomes).toContain('minecraft:plains');
    });

    it('getAllSpawns returns all indexed spawns', () => {
      const all = service.getAllSpawns();
      expect(Object.keys(all)).toContain('pikachu_base');
    });

    it('getAllBiomes returns sorted biome counts', () => {
      const biomes = service.getAllBiomes();
      expect(biomes['forests']).toBeGreaterThan(0);
    });

    it('getSpawnByForm returns spawns by form name', () => {
      const spawns = service.getSpawnByForm('base');
      expect(spawns.length).toBeGreaterThan(0);
    });

    it('getSpawnByBiome returns spawns for a biome', () => {
      const spawns = service.getSpawnByBiome('forests');
      expect(spawns.length).toBeGreaterThan(0);
    });
  });

  // ─── biome pages: direct + category spawns, distinct counts ──────────────────

  describe('biome lookups', () => {
    beforeEach(async () => {
      mockPokemonDataService.getSpeciesByName.mockImplementation(
        (name: string) => (name === 'eevee' ? { dex: 133 } : { dex: 25 }),
      );
      // Every non-banned folder returns this same file, so each rule is indexed
      // several times - exactly the duplication the counts must not see.
      jest.spyOn(service as any, 'readJsonFiles').mockResolvedValue([
        {
          spawnInfos: [
            {
              typeID: 'pokemon',
              spec: 'species:pikachu',
              rarity: 10,
              condition: { biomes: ['#pixelmon:spawning/forests'] },
            },
            {
              typeID: 'pokemon',
              spec: 'species:eevee',
              rarity: 5,
              condition: { biomes: ['minecraft:forests'] },
            },
          ],
        },
      ]);
      await service.loadSpawnData();
    });

    it('a concrete biome with a direct spawn still gets its categories spawns', () => {
      const names = new Set(
        service.getSpawnByBiome('minecraft:forests').map((s) => s.pokemonName),
      );
      expect(names).toEqual(new Set(['pikachu', 'eevee']));
    });

    it('a category label keeps only the spawns written against it', () => {
      const names = new Set(
        service.getSpawnByBiome('forests').map((s) => s.pokemonName),
      );
      expect(names).toEqual(new Set(['pikachu']));
    });

    it('getAllBiomes counts distinct Pokémon, matching the biome page', () => {
      const counts = service.getAllBiomes();
      expect(counts['minecraft:forests']).toBe(2);
      expect(counts['forests']).toBe(1);
    });
  });

  // ─── biome roster: time slots (SS-04) ────────────────────────────────────────

  describe('getPokemonByBiome times', () => {
    const rule = (spec: string, rarity: number, condition: any) => ({
      typeID: 'pokemon',
      spec,
      rarity,
      condition: { biomes: ['minecraft:plains'], ...condition },
    });

    const load = async (spawnInfos: any[]) => {
      jest
        .spyOn(service as any, 'readJsonFiles')
        .mockResolvedValue([{ spawnInfos }]);
      await service.loadSpawnData();
    };

    const rows = () =>
      Object.values(service.getPokemonByBiome('minecraft:plains')).flat();

    it('unions the times of two rules of the same Pokemon, upper-cased', async () => {
      await load([
        rule('species:pikachu', 10, { times: ['night'] }),
        rule('species:pikachu', 5, { times: ['MIDNIGHT', 'NIGHT'] }),
      ]);
      const pikachu = rows().find((r) => r.species === 'pikachu');
      expect(pikachu?.times?.slice().sort()).toEqual(['MIDNIGHT', 'NIGHT']);
    });

    it('a rule without times leaves times absent (any time)', async () => {
      await load([rule('species:pikachu', 10, {})]);
      const pikachu = rows().find((r) => r.species === 'pikachu');
      expect(pikachu).toBeDefined();
      expect(pikachu).not.toHaveProperty('times');
    });

    it('a timed rule plus an untimed rule means any time', async () => {
      await load([
        rule('species:pikachu', 10, { times: ['NIGHT'] }),
        rule('species:pikachu', 5, {}),
      ]);
      const pikachu = rows().find((r) => r.species === 'pikachu');
      expect(pikachu).toBeDefined();
      expect(pikachu).not.toHaveProperty('times');
    });

    it('keeps a palette variant apart from its base form, with its own times', async () => {
      await load([
        rule('species:pikachu', 10, { times: ['DAY'] }),
        rule('species:pikachu palette:pink', 1, { times: ['NIGHT'] }),
      ]);
      const all = rows().filter((r) => r.species === 'pikachu');
      expect(all).toHaveLength(2);
      expect(all.find((r) => r.palette === 'pink')?.times).toEqual(['NIGHT']);
      expect(all.find((r) => !r.palette)?.times).toEqual(['DAY']);
    });

    it('keeps the existing fields unchanged', async () => {
      await load([rule('species:pikachu', 10, { times: ['DAY'] })]);
      const pikachu = rows().find((r) => r.species === 'pikachu');
      expect(pikachu).toMatchObject({
        dex: 25,
        species: 'pikachu',
        rarity: 10,
        percentage: 100,
        times: ['DAY'],
      });
    });
  });
});
