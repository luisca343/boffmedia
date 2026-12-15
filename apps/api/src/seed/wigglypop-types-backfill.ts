import * as dotenv from 'dotenv';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { MySql2Database, drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import pino from 'pino';
import type { Logger } from 'nestjs-pino';

import { wigglypopListingMons } from '../_db/schema/SmartRotomWigglypop';
import { typesFor } from '../api/smartrotom/wigglypop/_shared/species-types.util';

const logger = pino({ name: 'wigglypop-types-backfill' });

type Db = MySql2Database<Record<string, never>>;

/** What the species lookup needs; the Nest service satisfies it structurally. */
export interface SpeciesLookup {
  getSpeciesByDex(dex: number): Parameters<typeof typesFor>[0];
}

export interface BackfillResult {
  /** Rows that got their types. */
  updated: number;
  /** Distinct (dex, form) pairs whose species is known but has no type to write. */
  skipped: number;
  /** Distinct dex numbers the datapack does not know: those rows stay NULL. */
  unknownDex: number[];
}

/**
 * One-off, safe to re-run: fills type1/type2 on listed Pokémon that predate the columns.
 *
 * Reads the distinct (dex, form) pairs still missing type1, resolves each against the
 * datapack with the same typesFor() the listing snapshot uses, and writes one UPDATE per pair
 * guarded by `type1 IS NULL`, so a second run updates nothing. Rows whose dex the datapack does
 * not know stay NULL and are reported (they just never match a type filter).
 */
export async function backfillWigglypopTypes(
  db: Db,
  species: SpeciesLookup,
): Promise<BackfillResult> {
  const pairs = await db
    .select({
      dex: wigglypopListingMons.dex,
      form: wigglypopListingMons.form,
    })
    .from(wigglypopListingMons)
    .where(isNull(wigglypopListingMons.type1))
    .groupBy(wigglypopListingMons.dex, wigglypopListingMons.form);

  const result: BackfillResult = { updated: 0, skipped: 0, unknownDex: [] };

  for (const { dex, form } of pairs) {
    const pokemon = species.getSpeciesByDex(dex);
    if (!pokemon) {
      if (!result.unknownDex.includes(dex)) result.unknownDex.push(dex);
      continue;
    }
    const { type1, type2 } = typesFor(pokemon, form);
    if (!type1) {
      result.skipped += 1;
      continue;
    }
    const [res] = await db
      .update(wigglypopListingMons)
      .set({ type1, type2 })
      .where(
        and(
          eq(wigglypopListingMons.dex, dex),
          form === null
            ? isNull(wigglypopListingMons.form)
            : eq(wigglypopListingMons.form, form),
          isNull(wigglypopListingMons.type1),
        ),
      );
    result.updated += res.affectedRows;
  }

  return result;
}

async function main() {
  dotenv.config({ quiet: true });
  const { env } = await import('@/config/env');
  const DATABASE_URL = env.DATABASE_URL;
  if (!DATABASE_URL) throw new Error('DATABASE_URL env var is required');

  // The datapack lives under public/ (an untracked junction): this has to run where it exists.
  const nestLogger = {
    log: (...a: unknown[]) => logger.info(a),
    warn: (...a: unknown[]) => logger.warn(a),
    error: (...a: unknown[]) => logger.error(a),
    debug: () => undefined,
  } as unknown as Logger;
  // Imported here, after dotenv: these modules read @/config/env when they load.
  const { MoveDataService } =
    await import('../api/smartrotom/pokemon/services/data/move-data.service');
  const { PokemonDataService } =
    await import('../api/smartrotom/pokemon/services/data/pokemon-data.service');
  const moves = new MoveDataService(nestLogger);
  const speciesData = new PokemonDataService(nestLogger, moves);
  await moves.loadMoveData();
  await speciesData.loadPokemonData();

  const connection = await mysql.createConnection(DATABASE_URL);
  const db = drizzle(connection);

  logger.info('Backfilling Wigglypop species types…');
  const { updated, skipped, unknownDex } = await backfillWigglypopTypes(
    db,
    speciesData,
  );
  const [{ left }] = await db
    .select({ left: sql<number>`count(*)` })
    .from(wigglypopListingMons)
    .where(isNull(wigglypopListingMons.type1));
  logger.info(
    `Done: ${updated} updated, ${skipped} skipped (no type), ${unknownDex.length} unknown dex ` +
      `${unknownDex.length ? `[${unknownDex.join(', ')}]` : ''}; ${left} rows still without type1.`,
  );

  await connection.end();
}

if (require.main === module) {
  main().catch((error) => {
    logger.error(error);
    process.exit(1);
  });
}
