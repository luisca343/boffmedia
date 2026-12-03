#!/usr/bin/env node
/**
 * Generate a backfill for a database whose schema already matches the journal
 * and whose migration ledger is empty. The operator verifies those conditions
 * before running the SQL. A fresh database needs `pnpm --filter api migrate`.
 *
 * Drizzle compares the latest ledger timestamp with the journal timestamps.
 * A missing ledger makes every migration pending, even on an existing schema.
 * Use Drizzle's own migration reader for the timestamps and file hashes.
 * The generated SQL leaves any non-empty ledger untouched.
 *
 *   node scripts/generate-migration-backfill.mjs          # write the file
 *   node scripts/generate-migration-backfill.mjs --check  # fail if it is stale
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = join(ROOT, 'apps/api');
const MIGRATIONS = join(API, 'drizzle/migrations');
const OUT = join(API, 'drizzle/backfill-drizzle-migrations.sql');

const check = process.argv.includes('--check');

// Resolved from apps/api, which is the package that owns drizzle-orm.
const require = createRequire(join(API, 'package.json'));
let readMigrationFiles;
try {
  ({ readMigrationFiles } = require('drizzle-orm/migrator'));
} catch (e) {
  console.error(
    `FAIL -- could not load drizzle-orm/migrator from apps/api (${e.message}).\n` +
      `This script deliberately uses drizzle's own reader so the hashes cannot drift\n` +
      `from what the migrator compares against. Do not replace it with a hand-rolled\n` +
      `sha256: that is a guess which works until a drizzle release changes it.\n`,
  );
  process.exit(1);
}

const journalPath = join(MIGRATIONS, 'meta/_journal.json');
if (!existsSync(journalPath)) {
  console.error(`FAIL -- ${journalPath} does not exist. This script is reading the wrong path.`);
  process.exit(1);
}
const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
const entries = journal.entries ?? [];

const migrations = readMigrationFiles({ migrationsFolder: MIGRATIONS });

// A reader that finds nothing would emit an empty, plausible-looking backfill
// that silently stamps the ledger as complete with zero rows in it.
if (migrations.length === 0) {
  console.error(
    'FAIL -- drizzle read ZERO migrations from drizzle/migrations. An empty backfill\n' +
      'is worse than none: it would create the ledger and leave it empty, which is the\n' +
      'exact state this file exists to fix.\n',
  );
  process.exit(1);
}
if (migrations.length !== entries.length) {
  console.error(
    `FAIL -- the journal lists ${entries.length} migrations but drizzle read ${migrations.length}.\n` +
      `The two disagree, so neither can be trusted to say what is applied.\n`,
  );
  process.exit(1);
}

const tagFor = (folderMillis) => {
  const hit = entries.find((e) => e.when === folderMillis);
  return hit ? hit.tag : '(not in journal)';
};

const rows = migrations
  .map(
    (m, i) =>
      `  ${i === 0 ? 'SELECT' : 'UNION ALL SELECT'} '${m.hash}', ${m.folderMillis}` +
      `  -- ${tagFor(m.folderMillis)}`,
  )
  .join('\n');

const sql = `-- GENERATED FILE -- DO NOT EDIT.
-- Source:     apps/api/drizzle/migrations (read through drizzle-orm's own readMigrationFiles)
-- Regenerate: node scripts/generate-migration-backfill.mjs
--
-- Records the current journal (${migrations.length} entries) in an empty ledger.
--
-- RUN THIS ONLY ON A DATABASE WHERE EVERY MIGRATION IN THE JOURNAL IS ALREADY
-- APPLIED. On a fresh database, run the migrations instead -- backfilling there
-- would skip them forever and leave you with an empty schema the tooling
-- believes is current.
--
-- Safe to run twice: the insert is guarded on the ledger being empty, so a
-- non-empty ledger is left exactly as it was rather than being appended to.
--
--   mysql -u <user> -p <database> < apps/api/drizzle/backfill-drizzle-migrations.sql

CREATE TABLE IF NOT EXISTS \`__drizzle_migrations\` (
  id serial primary key,
  hash text not null,
  created_at bigint
);

-- Read the count once before inserting the journal entries.
SET @ledger_rows := (SELECT COUNT(*) FROM \`__drizzle_migrations\`);

INSERT INTO \`__drizzle_migrations\` (\`hash\`, \`created_at\`)
SELECT * FROM (
${rows}
) AS applied
WHERE @ledger_rows = 0;

-- What you should see: ${migrations.length} rows, and a newest \`created_at\` of
-- ${migrations[migrations.length - 1].folderMillis} (${tagFor(migrations[migrations.length - 1].folderMillis)}).
-- If \`ledger_rows_before\` is not 0, nothing was written and the ledger already
-- had content -- work out why before forcing anything.
SELECT
  @ledger_rows                                   AS ledger_rows_before,
  COUNT(*)                                       AS ledger_rows_now,
  MAX(created_at)                                AS newest_created_at
FROM \`__drizzle_migrations\`;
`;

if (check) {
  if (!existsSync(OUT)) {
    console.error(
      `FAIL -- ${OUT.replace(ROOT, '.')} does not exist.\n` +
        `Run: node scripts/generate-migration-backfill.mjs\n`,
    );
    process.exit(1);
  }
  const current = readFileSync(OUT, 'utf8');
  if (current !== sql) {
    console.error(
      `FAIL -- apps/api/drizzle/backfill-drizzle-migrations.sql is stale.\n\n` +
        `A migration was added, removed or edited since it was generated, so the file no\n` +
        `longer describes the journal. Applying a stale backfill marks the wrong set of\n` +
        `migrations as done -- and the ones it omits would then run against a schema that\n` +
        `already has them, which is the failure it exists to prevent.\n\n` +
        `Run: node scripts/generate-migration-backfill.mjs\n`,
    );
    process.exit(1);
  }
  console.log(
    `check-migration-backfill: backfill-drizzle-migrations.sql matches the journal ` +
      `(${migrations.length} migrations, newest ${tagFor(migrations[migrations.length - 1].folderMillis)}).\n`,
  );
} else {
  writeFileSync(OUT, sql, 'utf8');
  console.log(
    `Wrote apps/api/drizzle/backfill-drizzle-migrations.sql — ${migrations.length} migrations, ` +
      `newest ${tagFor(migrations[migrations.length - 1].folderMillis)}.\n\n` +
      `It is NOT applied. Run it yourself against a database where all ${migrations.length} are\n` +
      `already applied:\n\n` +
      `  mysql -u <user> -p <database> < apps/api/drizzle/backfill-drizzle-migrations.sql\n`,
  );
}
