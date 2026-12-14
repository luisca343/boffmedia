import * as dotenv from 'dotenv';
dotenv.config();

import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import { env } from '@/config/env';

import { rotomUsers } from '../_db/schema/SmartRotom';
import {
  ROOKER_INSTITUTIONS,
  rookerProfiles,
} from '../_db/schema/SmartRotomRooker';
import pino from 'pino';
import { eq } from 'drizzle-orm';

// The same derivation the runtime uses when a player is created — one definition, so a
// backfilled handle and a freshly minted one can never disagree.
import { baseHandle, dedupeHandle } from '../api/smartrotom/rooker/handle';
import {
  INSTITUTION_HANDLES,
  INSTITUTION_NAMES,
  INSTITUTION_UUIDS,
} from '../api/smartrotom/rooker/institutions';

const logger = pino({ name: 'rooker-seed' });

// Profiles are the only thing seeded (plus the two institution accounts). Trinos are NOT fabricated — the feed starts
// empty and real players fill it. What makes Rooker usable on day one is that every
// existing rotom_user already has a handle to be mentioned, followed and searched by.

export async function main() {
  const DATABASE_URL = env.DATABASE_URL;
  if (!DATABASE_URL) throw new Error('DATABASE_URL env var is required');

  const connection = await mysql.createConnection(DATABASE_URL);
  const db = drizzle(connection);

  // Institution accounts FIRST: the derived-profile pass below would otherwise hand the
  // Gobierno / Liga rotom_users rows an ordinary profile with no institution.
  let institutions = 0;
  for (const institution of ROOKER_INSTITUTIONS) {
    const uuid = INSTITUTION_UUIDS[institution];
    const handle = INSTITUTION_HANDLES[institution];
    const name = INSTITUTION_NAMES[institution];

    // Refuse rather than rename: a player who already owns the handle keeps it, and the
    // owner decides what to do with the institution account.
    const [owner] = await db
      .select({ uuid: rookerProfiles.uuid })
      .from(rookerProfiles)
      .where(eq(rookerProfiles.handle, handle))
      .limit(1);
    if (owner && owner.uuid !== uuid) {
      throw new Error(
        `Handle @${handle} is already owned by ${owner.uuid}; refusing to seed the ${institution} institution account`,
      );
    }

    await db
      .insert(rotomUsers)
      .values({ uuid, username: name })
      .onDuplicateKeyUpdate({ set: { username: name } });
    await db
      .insert(rookerProfiles)
      .values({ uuid, handle, displayName: name, institution })
      .onDuplicateKeyUpdate({
        set: { handle, displayName: name, institution },
      });
    institutions++;
  }
  logger.info(`${institutions} institution account(s) upserted`);

  const [users, existing] = await Promise.all([
    db
      .select({
        uuid: rotomUsers.uuid,
        username: rotomUsers.username,
      })
      .from(rotomUsers),
    db
      .select({ uuid: rookerProfiles.uuid, handle: rookerProfiles.handle })
      .from(rookerProfiles),
  ]);

  const withProfile = new Set(existing.map((p) => p.uuid));
  const taken = new Set(existing.map((p) => p.handle));

  const pending = users.filter((u) => !withProfile.has(u.uuid));

  logger.info(
    `${users.length} rotom_users · ${existing.length} already have a profile · seeding ${pending.length}`,
  );

  let created = 0;
  for (const user of pending) {
    const handle = dedupeHandle(baseHandle(user.username), taken);
    taken.add(handle);

    await db.insert(rookerProfiles).values({
      uuid: user.uuid,
      handle,
      displayName: user.username,
    });
    created++;
  }

  await connection.end();
  logger.info(`✓ Rooker seed complete — ${created} profile(s) created`);
}

// Direct invocation only; `seed:system` imports `main` and awaits it.
if (require.main === module) {
  main().catch((err) => {
    logger.error(err);
    process.exit(1);
  });
}
