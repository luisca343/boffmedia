import 'dotenv/config';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import { seedPasaporteBadges } from '../pasaporte';
import { seedChats, seedFurret, seedPlayerActivity } from './activity';
import { seedEconomy } from './economy';
import { seedPlayers } from './players';
import { seedGobierno, seedPlatform } from './platform';
import { seedRookerWidgets } from './rooker-widgets';

export async function seedRoster(db: MySql2Database) {
  return db.transaction(async (tx) => {
    const players = await seedPlayers(tx);
    await seedPasaporteBadges(tx);
    await seedPlayerActivity(tx, players);
    await seedChats(tx, players);
    await seedRookerWidgets(tx, players);
    await seedFurret(tx, players);
    await seedEconomy(tx, players);
    await seedPlatform(tx, players);
    await seedGobierno(tx, players);
    return players.length;
  });
}

async function main() {
  const uri = process.env.DATABASE_URL;
  if (
    !uri ||
    process.env.NODE_ENV === 'production' ||
    process.env.BOFFTEST_ROSTER_APPLY !== 'bofftest' ||
    new URL(uri).pathname !== '/bofftest'
  ) {
    throw new Error(
      'The roster requires BOFFTEST_ROSTER_APPLY=bofftest and a non-production bofftest connection.',
    );
  }

  const connection = await mysql.createConnection({
    uri,
    connectTimeout: 10_000,
    timezone: 'Z',
  });
  try {
    const [[target]] = await connection.query<mysql.RowDataPacket[]>(
      "SELECT DATABASE() AS name, GET_LOCK('bofftest:roster', 5) AS locked",
    );
    if (target.name !== 'bofftest' || target.locked !== 1) {
      throw new Error('Could not lock the verified bofftest database.');
    }
    const total = await seedRoster(drizzle(connection));
    console.log('Seeded fixtures for ' + total + ' players in bofftest.');
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const cause =
      typeof error === 'object' && error !== null && 'cause' in error
        ? (error.cause ?? error)
        : error;
    // Drizzle's wrapping error includes bound parameters. Log only MySQL's error code.
    const safeMessage =
      cause === error &&
      error instanceof Error &&
      !('code' in error) &&
      !('query' in error)
        ? error.message
        : ((cause as { code?: string })?.code ?? 'Seed failed');
    console.error(safeMessage);
    process.exitCode = 1;
  });
}
