import { HttpException, Injectable } from '@nestjs/common';
import { PokemonDataManagementService } from './services/pokemon-data-management.service';
import {
  PokedexManagementService,
  RegistrationResult,
} from './services/pokedex-management.service';
import { PokemonIntegrationService } from './services/pokemon-integration.service';
import { Pokemon } from './interfaces/pokemon.interface';
import { EvoTreeNode } from './services/data/pokemon-data.service';
import { FuseResult } from 'fuse.js';
import { FullMove } from './entities/pokemon-move.entity';
import { SpawnInfo } from './entities/pokemon-spawn.entity';
import { Logger } from 'nestjs-pino';

@Injectable()
export class PokemonFacadeService {
  constructor(
    private readonly logger: Logger,

    private readonly pokemonDataService: PokemonDataManagementService,
    private readonly pokedexService: PokedexManagementService,
    private readonly integrationService: PokemonIntegrationService,
  ) {}

  // ==================== INITIALIZATION ====================

  async initializeService(): Promise<void> {
    try {
      await this.pokemonDataService.initializeData();
    } catch (error: any) {
      this.logger.error('Error initializing Pokemon service:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(
        `Pokemon service initialization failed: ${error.message}`,
      );
    }
  }

  // ==================== POKEMON DATA OPERATIONS ====================

  getAllPokemon(): Pokemon[] {
    try {
      return this.pokemonDataService.getAllPokemon();
    } catch (error: any) {
      this.logger.error('Error getting all Pokemon:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve all Pokemon: ${error.message}`);
    }
  }

  getPokemonByDex(dex: number): Pokemon | undefined {
    try {
      return this.pokemonDataService.getPokemonByDex(dex);
    } catch (error: any) {
      this.logger.error(`Error getting Pokemon by dex ${dex}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon by dex: ${error.message}`);
    }
  }

  getPokemonByName(name: string): Pokemon | undefined {
    try {
      return this.pokemonDataService.getPokemonByName(name);
    } catch (error: any) {
      this.logger.error(`Error getting Pokemon by name ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon by name: ${error.message}`);
    }
  }

  searchPokemonByName(
    name: string,
    amount: number = 16,
  ): FuseResult<Pokemon>[] {
    try {
      return this.pokemonDataService.searchPokemonByName(name, amount);
    } catch (error: any) {
      this.logger.error(`Error searching Pokemon by name ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to search Pokemon: ${error.message}`);
    }
  }

  getPokemonNames(): string[] {
    try {
      return this.pokemonDataService.getPokemonNames();
    } catch (error: any) {
      this.logger.error('Error getting Pokemon names:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon names: ${error.message}`);
    }
  }

  countPokemon(): number {
    try {
      return this.pokemonDataService.countPokemon();
    } catch (error: any) {
      this.logger.error('Error counting Pokemon:', error);
      return 0;
    }
  }

  /** Catalogue sizes for the Pokédex sidebar, from the in-memory data (no payload lists). */
  getCatalogCounts(): {
    pokemon: number;
    moves: number;
    abilities: number;
    biomes: number;
  } {
    try {
      return {
        pokemon: this.pokemonDataService.countPokemon(),
        moves: this.pokemonDataService.getAllMoves().length,
        abilities: this.pokemonDataService.getAllAbilities().length,
        biomes: Object.keys(this.pokemonDataService.getBiomes()).length,
      };
    } catch (error: any) {
      this.logger.error('Error getting catalogue counts:', error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve catalogue counts: ${error.message}`);
    }
  }

  // ==================== EVOLUTION OPERATIONS ====================

  getEvoTree(id: number): {
    depth: number;
    tree: { [key: string]: EvoTreeNode };
  } {
    try {
      return this.pokemonDataService.getEvoTree(id);
    } catch (error: any) {
      this.logger.error(`Error getting evolution tree for ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve evolution tree: ${error.message}`);
    }
  }

  getNextPrev(id: number): {
    prev: Pokemon | undefined;
    next: Pokemon | undefined;
  } {
    try {
      return this.pokemonDataService.getNextPrev(id);
    } catch (error: any) {
      this.logger.error(`Error getting next/prev for ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve next/prev Pokemon: ${error.message}`);
    }
  }

  // ==================== MOVE OPERATIONS ====================

  getAllMoves(): { name: string; count: number }[] {
    try {
      return this.pokemonDataService.getAllMoves();
    } catch (error: any) {
      this.logger.error('Error getting all moves:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve all moves: ${error.message}`);
    }
  }

  getMove(name: string): FullMove | undefined {
    try {
      return this.pokemonDataService.getMove(name);
    } catch (error: any) {
      this.logger.error(`Error getting move ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve move: ${error.message}`);
    }
  }

  getPokemonMoves(id: number, formIndex: number): any {
    try {
      return this.pokemonDataService.getPokemonMoves(id, formIndex);
    } catch (error: any) {
      this.logger.error(
        `Error getting moves for Pokemon ${id}, form ${formIndex}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon moves: ${error.message}`);
    }
  }

  getPokemonByMove(
    name: string,
  ): { speciesID: number; form: string }[] | undefined {
    try {
      return this.pokemonDataService.getPokemonByMove(name);
    } catch (error: any) {
      this.logger.error(`Error getting Pokemon by move ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon by move: ${error.message}`);
    }
  }

  // ==================== ABILITY OPERATIONS ====================

  getAllAbilities(): { name: string; count: number }[] {
    try {
      return this.pokemonDataService.getAllAbilities();
    } catch (error: any) {
      this.logger.error('Error getting all abilities:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve all abilities: ${error.message}`);
    }
  }

  getAbility(name: string): any {
    try {
      return this.pokemonDataService.getAbility(name);
    } catch (error: any) {
      this.logger.error(`Error getting ability ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve ability: ${error.message}`);
    }
  }

  getPokemonByAbility(
    name: string,
  ): { speciesID: number; form: string; speciesName: string }[] {
    try {
      return this.pokemonDataService.getPokemonByAbility(name);
    } catch (error: any) {
      this.logger.error(`Error getting Pokemon by ability ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(
        `Failed to retrieve Pokemon by ability: ${error.message}`,
      );
    }
  }

  // ==================== SPAWN OPERATIONS ====================

  getSpawnByPokemon(name: string): SpawnInfo[] {
    try {
      return this.pokemonDataService.getSpawnByPokemon(name);
    } catch (error: any) {
      this.logger.error(`Error getting spawns for Pokemon ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon spawns: ${error.message}`);
    }
  }

  getBiomes(): { name: string; count: number }[] {
    try {
      const biomesObject = this.pokemonDataService.getBiomes();
      return Object.entries(biomesObject).map(([name, count]) => ({
        name,
        count,
      }));
    } catch (error: any) {
      this.logger.error('Error getting biomes:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve biomes: ${error.message}`);
    }
  }

  getPokemonByBiome(name: string): {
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
    try {
      return this.pokemonDataService.getPokemonByBiome(name);
    } catch (error: any) {
      this.logger.error(`Error getting Pokemon by biome ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon by biome: ${error.message}`);
    }
  }

  getBiomesByPokemon(name: string): string[] {
    try {
      return this.pokemonDataService.getBiomesByPokemon(name);
    } catch (error: any) {
      this.logger.error(`Error getting biomes for Pokemon ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(
        `Failed to retrieve biomes for Pokemon: ${error.message}`,
      );
    }
  }

  // ==================== IMAGE OPERATIONS ====================

  async getImage(params: {
    pokemonId?: number;
    formName: string;
    paletteName?: string;
    uuid: string;
    type?: string;
    hide?: number;
  }): Promise<any> {
    try {
      return await this.pokemonDataService.getImage(params);
    } catch (error: any) {
      this.logger.error('Error getting Pokemon image:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Pokemon image: ${error.message}`);
    }
  }

  getItemSprite(name: string): any {
    try {
      return this.pokemonDataService.getItemSprite(name);
    } catch (error: any) {
      this.logger.error(`Error getting item sprite ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve item sprite: ${error.message}`);
    }
  }

  // ==================== POKEDEX OPERATIONS ====================

  async registerPokemon(
    uuid: string,
    pokemonId: number,
    form: string,
    palette: string,
    status: number,
  ): Promise<RegistrationResult> {
    try {
      return await this.pokedexService.registerPokemon(
        uuid,
        pokemonId,
        form,
        palette,
        status,
      );
    } catch (error: any) {
      this.logger.error('Error registering Pokemon:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to register Pokemon: ${error.message}`);
    }
  }

  async updateDex(
    uuid: string,
    data: { SEEN: number[]; CAUGHT: number[] },
  ): Promise<any> {
    try {
      return await this.integrationService.updateDexWithSync(uuid, data);
    } catch (error: any) {
      this.logger.error('Error updating dex:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update dex: ${error.message}`);
    }
  }

  async getPokedexStatistics(uuid: string): Promise<any> {
    try {
      return await this.pokedexService.getPokedexStatistics(uuid);
    } catch (error: any) {
      this.logger.error(`Error getting pokedex statistics for ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(
        `Failed to retrieve pokedex statistics: ${error.message}`,
      );
    }
  }

  async getDetailedPokedexStatus(uuid: string): Promise<any> {
    try {
      return await this.pokedexService.getDetailedPokedexStatus(uuid);
    } catch (error: any) {
      this.logger.error(
        `Error getting detailed pokedex status for ${uuid}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(
        `Failed to retrieve detailed pokedex status: ${error.message}`,
      );
    }
  }

  async getPokedexRegistries(
    uuid: string,
    limit?: number,
    since?: Date,
  ): Promise<any[]> {
    try {
      return await this.pokedexService.getPokedexRegistries(uuid, limit, since);
    } catch (error: any) {
      this.logger.error(`Error getting pokedex registries for ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(
        `Failed to retrieve pokedex registries: ${error.message}`,
      );
    }
  }

  // ==================== INTEGRATION OPERATIONS ====================

  async getTerasPokemonShowdownData(): Promise<any> {
    try {
      return await this.integrationService.getTerasPokemonShowdownData();
    } catch (error: any) {
      this.logger.error('Error getting Teras Pokemon Showdown data:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Showdown data: ${error.message}`);
    }
  }

  // ==================== WORDLE OPERATIONS ====================

  getWordleData(): any[] {
    try {
      return this.pokemonDataService.getWordleData();
    } catch (error: any) {
      this.logger.error('Error getting Wordle data:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve Wordle data: ${error.message}`);
    }
  }

  // ==================== SPRITE MANIFEST OPERATIONS ====================

  getSpriteManifest(): any {
    try {
      return this.pokemonDataService.getSpriteManifest();
    } catch (error: any) {
      this.logger.error('Error getting sprite manifest:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve sprite manifest: ${error.message}`);
    }
  }

  async refreshSpriteManifest(): Promise<void> {
    try {
      await this.pokemonDataService.refreshSpriteManifest();
    } catch (error: any) {
      this.logger.error('Error refreshing sprite manifest:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to refresh sprite manifest: ${error.message}`);
    }
  }

  // ==================== PMD OPERATIONS ====================

  async getPmdPortrait(name: string): Promise<{ url: string }> {
    try {
      return await this.pokemonDataService.getPmdPortrait(name);
    } catch (error: any) {
      this.logger.error(`Error getting PMD portrait for ${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve PMD portrait: ${error.message}`);
    }
  }
}
