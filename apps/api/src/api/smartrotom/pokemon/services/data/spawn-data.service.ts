import { wingullPath } from '../../pixelmon-paths';
import { Injectable } from '@nestjs/common';
import { BaseDataService } from './base-data.service';
import { PokemonDataService } from './pokemon-data.service';
import { SpawnInfos } from '../../interfaces/pokemon.interface';
import { SpawnInfo } from '../../entities/pokemon-spawn.entity';
import { Logger } from 'nestjs-pino';
import { BiomeTagService } from './biome-tag.service';
import { readBiomeKeys } from '../../utils/biome-keys';

/** A real biome id (`ns:path`), as opposed to a category label (`swamps`) or a tag (`#ns:tag`). */
function isConcreteBiomeId(biome: string): boolean {
  return biome.includes(':') && !biome.startsWith('#');
}

@Injectable()
export class SpawnDataService extends BaseDataService {
  constructor(
    private readonly logger: Logger,
    private readonly pokemonDataService: PokemonDataService,
    private readonly biomeTagService: BiomeTagService,
  ) {
    super();
  }

  private spawnByPokemon: { [key: string]: SpawnInfo[] } = {};
  private spawnByDex: { [key: string]: SpawnInfo[] } = {};
  private spawnByForm: { [key: string]: SpawnInfo[] } = {};
  private spawnByPalette: { [key: string]: SpawnInfo[] } = {};
  private spawnByPokemonAndForm: { [key: string]: SpawnInfo[] } = {};
  /** Keyed by category label or literal biome id, exactly as the condition reads. */
  private spawnByBiome: { [key: string]: SpawnInfo[] } = {};
  /** Keyed by concrete biome id, after expanding category tags. */
  private spawnByResolvedBiome: { [key: string]: SpawnInfo[] } = {};

  async loadSpawnData() {
    const startingTime = Date.now();
    this.spawnByPokemon = {};
    this.spawnByDex = {};
    this.spawnByForm = {};
    this.spawnByPalette = {};
    this.spawnByPokemonAndForm = {};
    this.spawnByBiome = {};
    this.spawnByResolvedBiome = {};

    // Categories are tag references in 9.4.3, so the tag table has to exist
    // before any spawnInfo is indexed against it.
    await this.biomeTagService.loadBiomeTags();

    const folders = [
      'caverock',
      'curry',
      'fishing',
      'forage',
      'grass',
      'headbutt',
      'legendaries',
      'megas',
      'npcs',
      'rocksmash',
      'standard',
      'sweetscent',
    ];

    for (const folder of folders) {
      const defaultDir = 'data/pixelmon/spawning/' + folder;
      const publicDir = wingullPath('data/pixelmon/spawning', folder);

      const spawnData = await this.readJsonFiles(defaultDir, publicDir);

      spawnData.forEach((data: SpawnInfos) =>
        this.processSpawnInfos(data, folder),
      );
    }

    this.logger.log(`Loaded spawn data in ${Date.now() - startingTime}ms`);
  }

  private processSpawnInfos(data: SpawnInfos, folder: string) {
    if (folder === 'npcs') return;

    data.spawnInfos.forEach((spawnInfo: any) => {
      if (spawnInfo.typeID !== 'pokemon') return;

      // Greninja lists palette before form. Read the fields independently.
      const fields: Record<string, string> = Object.fromEntries(
        String(spawnInfo.spec)
          .toLowerCase()
          .trim()
          .split(/\s+/)
          .map((token) => token.split(':', 2)),
      );
      const speciesName = fields.species;
      if (!speciesName) return;
      const pokemon = this.pokemonDataService.getSpeciesByName(speciesName);
      const form =
        fields.form || fields.f || pokemon?.defaultForms?.[0] || 'base';
      const palette = fields.palette;
      const biomes = readBiomeKeys(spawnInfo.condition);
      const pokemonID = speciesName + '_' + form;
      spawnInfo.spawnType = folder;
      spawnInfo.pokemonName = speciesName;
      spawnInfo.pokemonForm = form;
      spawnInfo.pokemonPalette = palette;
      spawnInfo.gender =
        this.pokemonDataService.getSpeciesByNameWithForm(pokemonID)?.gender;
      spawnInfo.pokemonDex = pokemon?.dex || 0;

      this.addSpawnInfoToBiomes(biomes, spawnInfo);
      this.addSpawnInfoToCollections(speciesName, form, pokemonID, spawnInfo);
    });
  }

  private excludedBiomes(spawn: SpawnInfo): Set<string> {
    const anti = (
      spawn as SpawnInfo & { anticondition?: { biomes?: string[] } }
    ).anticondition;
    // Keep conditional vetoes for the live scanner. Weather and time can change.
    if (!anti || Object.keys(anti).some((key) => key !== 'biomes'))
      return new Set();
    return new Set(
      readBiomeKeys(anti).flatMap((b) =>
        this.biomeTagService.resolveBiomeReference(b),
      ),
    );
  }

  private addSpawnInfoToBiomes(
    biomes: string[] | undefined,
    spawnInfo: SpawnInfo,
  ) {
    const excluded = this.excludedBiomes(spawnInfo);
    biomes?.forEach((biome) => {
      if (excluded.has(biome)) return;
      const resolvedIds = this.biomeTagService.resolveBiomeReference(biome);
      if (isConcreteBiomeId(biome) && !resolvedIds.length) return;
      if (!this.spawnByBiome[biome]) this.spawnByBiome[biome] = [];
      this.spawnByBiome[biome].push(spawnInfo);

      // A category covers many biomes and many categories overlap, so the same
      // spawnInfo reaches one biome more than once - dedupe on the way in.
      resolvedIds.forEach((resolved) => {
        if (excluded.has(resolved)) return;
        if (!this.spawnByResolvedBiome[resolved]) {
          this.spawnByResolvedBiome[resolved] = [];
        }
        const bucket = this.spawnByResolvedBiome[resolved];
        if (bucket[bucket.length - 1] !== spawnInfo) bucket.push(spawnInfo);
      });
    });
  }

  private addSpawnInfoToCollections(
    speciesName: string | undefined,
    form: string,
    pokemonID: string,
    spawnInfo: SpawnInfo,
  ) {
    if (!speciesName) return;

    if (!this.spawnByPokemon[speciesName])
      this.spawnByPokemon[speciesName] = [];
    this.spawnByPokemon[speciesName].push(spawnInfo);

    if (!this.spawnByDex[`${spawnInfo.pokemonDex}`])
      this.spawnByDex[`${spawnInfo.pokemonDex}`] = [];
    this.spawnByDex[`${spawnInfo.pokemonDex}`].push(spawnInfo);

    if (spawnInfo.pokemonForm) {
      if (!this.spawnByForm[spawnInfo.pokemonForm])
        this.spawnByForm[spawnInfo.pokemonForm] = [];
      this.spawnByForm[spawnInfo.pokemonForm].push(spawnInfo);
    }

    if (spawnInfo.pokemonPalette) {
      if (!this.spawnByPalette[spawnInfo.pokemonPalette])
        this.spawnByPalette[spawnInfo.pokemonPalette] = [];
      this.spawnByPalette[spawnInfo.pokemonPalette].push(spawnInfo);
    }

    if (!this.spawnByPokemonAndForm[pokemonID])
      this.spawnByPokemonAndForm[pokemonID] = [];
    this.spawnByPokemonAndForm[pokemonID].push(spawnInfo);
  }

  getSpawnByPokemon(name: string): SpawnInfo[] {
    return this.spawnByPokemonAndForm[name] || [];
  }

  getBiomesByPokemon(name: string): string[] {
    const spawnInfos = this.getSpawnByPokemon(name);
    return spawnInfos.reduce((acc: string[], spawnInfo: SpawnInfo) => {
      return [...acc, ...readBiomeKeys(spawnInfo.condition)];
    }, []);
  }

  getSpawnByDex(dex: number): SpawnInfo[] {
    return this.spawnByDex[dex.toString()] || [];
  }

  getSpawnByForm(form: string): SpawnInfo[] {
    return this.spawnByForm[form] || [];
  }

  getSpawnByPalette(palette: string): SpawnInfo[] {
    return this.spawnByPalette[palette] || [];
  }

  getSpawnByPokemonAndForm(pokemonID: string): SpawnInfo[] {
    return this.spawnByPokemonAndForm[pokemonID] || [];
  }

  /**
   * Spawns for a biome, by category label or by concrete biome id.
   *
   * Category labels (`all_forests`, `mesas`) are what the Pokedex has always
   * linked to, so they win. A concrete id (`minecraft:badlands`) falls through
   * to the resolved index, which is what makes /localizacion/minecraft:badlands
   * answerable at all.
   */
  /**
   * Everything that can spawn in `biome`.
   *
   * A concrete id (`minecraft:swamp`) gets its category-expanded bucket: a literal id resolves
   * to itself, so that bucket already holds the spawns that name it directly PLUS every spawn
   * of the categories covering it. Preferring the direct bucket (the old behaviour) hid all
   * category spawns from any biome that had even one direct spawn.
   * A category label (`swamps`) or a tag (`#…`) is not a place: it keeps the spawns written
   * against it.
   */
  getSpawnByBiome(biome: string): SpawnInfo[] {
    if (isConcreteBiomeId(biome)) {
      return this.spawnByResolvedBiome[biome] || this.spawnByBiome[biome] || [];
    }
    return this.spawnByBiome[biome] || [];
  }

  /** Spawns for a concrete biome id only, ignoring category labels. */
  getSpawnByResolvedBiome(biome: string): SpawnInfo[] {
    return this.spawnByResolvedBiome[biome] || [];
  }

  /** Every concrete biome id that has at least one spawn, with its spawn count. */
  getAllResolvedBiomes(): { [key: string]: number } {
    const counts = Object.fromEntries(
      Object.entries(this.spawnByResolvedBiome).map(([biome, spawns]) => [
        biome,
        spawns.length,
      ]),
    );

    return Object.fromEntries(
      Object.entries(counts).sort(([, a], [, b]) => b - a),
    );
  }

  /** Concrete biome ids a Pokemon can spawn in, categories already expanded. */
  getResolvedBiomesByPokemon(name: string): string[] {
    const out = new Set<string>();
    for (const spawnInfo of this.getSpawnByPokemon(name)) {
      for (const biome of readBiomeKeys(spawnInfo.condition)) {
        for (const resolved of this.biomeTagService.resolveBiomeReference(
          biome,
        )) {
          if (!this.excludedBiomes(spawnInfo).has(resolved)) out.add(resolved);
        }
      }
    }
    return [...out];
  }

  getAllSpawns(): { [key: string]: SpawnInfo[] } {
    return this.spawnByPokemonAndForm;
  }

  /**
   * Every biome key a player can look up, with how many distinct Pokémon (species + form)
   * spawn there - the same number the biome page states, so list and page agree.
   *
   * Keys are the category labels as written plus every concrete biome reachable through a
   * category, not only the ids a condition names literally. Counting raw spawn rules (the old
   * behaviour) double-counted a Pokémon with several rules and ignored category spawns.
   */
  getAllBiomes(): { [key: string]: number } {
    const keys = new Set([
      ...Object.keys(this.spawnByBiome),
      ...Object.keys(this.spawnByResolvedBiome),
    ]);
    const counts: [string, number][] = [];
    for (const biome of keys) {
      const distinct = new Set(
        this.getSpawnByBiome(biome).map(
          (s) => `${s.pokemonDex || s.pokemonName}:${s.pokemonForm || 'base'}`,
        ),
      );
      if (distinct.size > 0) counts.push([biome, distinct.size]);
    }
    return Object.fromEntries(counts.sort(([, a], [, b]) => b - a));
  }

  getPokemonByBiome(biomeName: string): {
    [key: string]: Array<{
      dex: number;
      species: string;
      form: string;
      palette: string;
      rarity: number;
      percentage: number;
      times?: string[];
    }>;
  } {
    const biomeData = this.getSpawnByBiome(biomeName);
    const spawns: {
      [key: string]: Array<{
        dex: number;
        species: string;
        form: string;
        palette: string;
        rarity: number;
        percentage: number;
        times?: string[];
      }>;
    } = {};

    const totals: { [key: string]: number } = {};
    const pokemonAcc: {
      [key: string]: {
        dex: number;
        species: string;
        form: string;
        palette: string;
        rarity: number;
        percentage: number;
        times?: string[];
      };
    } = {};

    biomeData.forEach((spawn) => {
      if (!totals[spawn.spawnType]) totals[spawn.spawnType] = 0;
      totals[spawn.spawnType] += spawn.rarity;
    });

    // Rows with at least one rule that sets no time can spawn at any time, whatever their
    // other rules say, so their `times` is dropped once all rules are merged.
    const anyTime = new Set<string>();

    for (const spawn of biomeData) {
      // Separators keep name, form and palette apart (no "ab"+"c" vs "a"+"bc" collision).
      const id = `${spawn.spawnType}_${spawn.pokemonName}|${spawn.pokemonForm ?? ''}|${spawn.pokemonPalette ?? ''}`;
      if (!this.hasTimes(spawn)) anyTime.add(id);
      if (!spawns[spawn.spawnType]) spawns[spawn.spawnType] = [];
      if (!pokemonAcc[id]) {
        pokemonAcc[id] = this.getPokemonSprite(spawn, totals[spawn.spawnType]);
        this.addTimes(pokemonAcc[id], spawn);
      } else {
        this.addTimes(pokemonAcc[id], spawn);
        pokemonAcc[id].rarity += spawn.rarity;
        pokemonAcc[id].percentage = totals[spawn.spawnType]
          ? (pokemonAcc[id].rarity / totals[spawn.spawnType]) * 100
          : 0;
      }
    }

    for (const id of anyTime) delete pokemonAcc[id].times;

    // Add each pokemonAcc to the spawns object
    for (const key in pokemonAcc) {
      spawns[key.split('_')[0]].push(pokemonAcc[key]);
    }

    // Sort each spawn type by rarity
    for (const key in spawns) {
      spawns[key] = spawns[key].sort((a, b) => b.rarity - a.rarity);
    }

    // Sort the spawn types by amount of pokemon
    const sortedSpawns = Object.keys(spawns).sort(
      (a, b) => spawns[b].length - spawns[a].length,
    );
    const sortedSpawnsObj: { [key: string]: any } = {};
    sortedSpawns.forEach((key) => {
      sortedSpawnsObj[key] = spawns[key];
    });

    return sortedSpawnsObj;
  }

  private hasTimes(spawn: SpawnInfo): boolean {
    const slots = spawn.condition?.times;
    return (
      Array.isArray(slots) &&
      slots.some((slot) => typeof slot === 'string' && slot)
    );
  }

  /**
   * Union of the merged rules' time slots, upper-cased. A rule with no times
   * contributes nothing here; getPokemonByBiome then drops `times` from any row
   * that has such a rule (it can spawn at any time).
   */
  private addTimes(row: { times?: string[] }, spawn: SpawnInfo): void {
    const slots = spawn.condition?.times;
    if (!Array.isArray(slots) || slots.length === 0) return;
    const merged = new Set(row.times ?? []);
    for (const slot of slots) {
      if (typeof slot === 'string' && slot) merged.add(slot.toUpperCase());
    }
    if (merged.size > 0) row.times = [...merged];
  }

  private getPokemonSprite(spawn: SpawnInfo, total: number) {
    const pokemon = this.pokemonDataService.getSpeciesByName(spawn.pokemonName);
    return {
      dex: pokemon?.dex || 0,
      species: spawn.pokemonName,
      form: spawn.pokemonForm,
      palette: spawn.pokemonPalette ?? '',
      rarity: spawn.rarity,
      percentage: total ? (spawn.rarity / total) * 100 : 0,
    };
  }
}
