import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection, Connection, RowDataPacket } from 'mysql2/promise';
import {
  describeIntegration,
  getIntegrationDatabaseConfig,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';

// SC-95..SC-98: migration 0002_furrettoday_sections converts the free-text
// rotom_news.category into the five section slugs. Runs on the disposable
// Testcontainers MySQL only; the SQL is read from the same files the owner runs.

const MIGRATIONS = join(process.cwd(), 'drizzle', 'migrations');
const ROLLBACK = join(process.cwd(), 'drizzle', 'rollback');

const read = (dir: string, file: string) =>
  readFileSync(join(dir, file), 'utf8');

// drizzle runs the migration statement by statement.
const migrationStatements = read(MIGRATIONS, '0002_furrettoday_sections.sql')
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter(Boolean);

// The owner scripts are plain files: drop `--` comment lines, split on `;`.
// (No semicolon appears inside a string literal in either file.)
const scriptStatements = (file: string) =>
  read(ROLLBACK, file)
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

const precheckStatements = scriptStatements(
  '0002_furrettoday_sections.precheck.sql',
);
const downStatements = scriptStatements('0002_furrettoday_sections.down.sql');

const TAG = 'furret-mig-';
const LEGACY: Array<[title: string, category: string | null, slug: string]> = [
  ['events', 'Eventos', 'servidor'],
  ['competitive', 'Competitivo', 'torneos'],
  ['culture', 'Cultura', 'comunidad'],
  ['guides', 'Guías', 'guias'],
  ['opinion', 'Opinión', 'opinion'],
  ['padded', '  Torneos ', 'torneos'],
  ['misc', 'Misc', 'servidor'],
  ['null', null, 'servidor'],
];

describeIntegration('Furret category migration 0002 (MySQL)', () => {
  let conn: Connection;

  const run = async (statements: string[]) => {
    for (const statement of statements) await conn.query(statement);
  };

  const rows = async <T extends RowDataPacket = RowDataPacket>(
    sql: string,
  ): Promise<T[]> => (await conn.query<T[]>(sql))[0];

  const newsByTitle = async () => {
    const found = await rows(
      `SELECT title, category FROM rotom_news WHERE title LIKE '${TAG}%'`,
    );
    return new Map(
      found.map((r) => [String(r.title).slice(TAG.length), r.category]),
    );
  };

  const columns = async () =>
    new Map(
      (
        await rows(
          `SELECT column_name AS name, column_type AS type, is_nullable AS nullable,
                  column_default AS dflt
           FROM information_schema.columns
           WHERE table_schema = DATABASE() AND table_name = 'rotom_news'`,
        )
      ).map((r) => [String(r.name), r]),
    );

  const insertLegacy = async () => {
    for (const [title, category] of LEGACY) {
      await conn.query(
        'INSERT INTO rotom_news (title, content, category) VALUES (?, ?, ?)',
        [`${TAG}${title}`, 'body', category],
      );
    }
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    const cfg = getIntegrationDatabaseConfig();
    conn = await createConnection({ ...cfg, multipleStatements: false });
  });

  afterAll(async () => {
    await conn.query(`DELETE FROM rotom_news WHERE title LIKE '${TAG}%'`);
    await conn.end();
    // Leave the ledger whole for any later suite in the same run.
    await runMigrations();
    await teardownIntegration();
  });

  it('SC-95..SC-98: precheck, forward conversion and down script', async () => {
    // Back to the pre-0002 shape (varchar category, no new columns, no ledger row).
    await run(downStatements);
    let cols = await columns();
    expect(String(cols.get('category')?.type)).toMatch(/^varchar/);
    expect(cols.has('category_legacy')).toBe(false);

    await conn.query(`DELETE FROM rotom_news WHERE title LIKE '${TAG}%'`);
    await insertLegacy();
    const before = await rows(
      `SELECT title, category FROM rotom_news WHERE title LIKE '${TAG}%' ORDER BY title`,
    );

    // SC-95: the precheck is read-only and predicts the slugs.
    expect(precheckStatements.length).toBeGreaterThanOrEqual(3);
    for (const statement of precheckStatements) {
      expect(statement.trimStart().toUpperCase().startsWith('SELECT')).toBe(
        true,
      );
    }
    const [, predicted, nulls] = await Promise.all(
      precheckStatements.map((s) => rows(s)),
    ).then((r) => [r[0], r[1], r[2]]);
    const slugOf = new Map(
      predicted.map((r) => [r.category as string | null, r.slug as string]),
    );
    for (const [, category, slug] of LEGACY) {
      expect(slugOf.get(category)).toBe(slug);
    }
    expect(Number(nulls[0].null_category_rows)).toBeGreaterThanOrEqual(1);
    expect(
      await rows(
        `SELECT title, category FROM rotom_news WHERE title LIKE '${TAG}%' ORDER BY title`,
      ),
    ).toEqual(before);

    // SC-96 / SC-97: apply the migration statements.
    await run(migrationStatements);
    const migrated = await newsByTitle();
    for (const [title, , slug] of LEGACY) {
      expect(migrated.get(title)).toBe(slug);
    }
    const legacy = await rows(
      `SELECT title, category_legacy FROM rotom_news WHERE title LIKE '${TAG}%'`,
    );
    const legacyByTitle = new Map(
      legacy.map((r) => [String(r.title).slice(TAG.length), r.category_legacy]),
    );
    for (const [title, category] of LEGACY) {
      expect(legacyByTitle.get(title)).toBe(category);
    }
    cols = await columns();
    expect(cols.get('category')).toMatchObject({
      type: "enum('servidor','torneos','comunidad','guias','opinion')",
      nullable: 'NO',
      dflt: 'servidor',
    });
    for (const name of [
      'category_legacy',
      'cover_figure',
      'cover_label',
      'big_words',
      'exclusive',
    ]) {
      expect(cols.has(name)).toBe(true);
    }

    // SC-98: a row created after the migration has no legacy text.
    await conn.query(
      'INSERT INTO rotom_news (title, content, category) VALUES (?, ?, ?)',
      [`${TAG}after`, 'body', 'guias'],
    );
    await run(downStatements);

    const restored = await newsByTitle();
    for (const [title, category] of LEGACY) {
      // Originals come back exactly; a NULL original comes back as 'Servidor'
      // (OQ-1: it cannot be told apart from a post-migration row).
      expect(restored.get(title)).toBe(category ?? 'Servidor');
    }
    expect(restored.get('after')).toBe('Guías');
    cols = await columns();
    expect(String(cols.get('category')?.type)).toMatch(/^varchar/);
    expect(cols.get('category')?.nullable).toBe('YES');
    for (const name of [
      'category_legacy',
      'cover_figure',
      'cover_label',
      'big_words',
      'exclusive',
    ]) {
      expect(cols.has(name)).toBe(false);
    }

    // The down script also removes the ledger row, so a re-apply is possible.
    await runMigrations();
    cols = await columns();
    expect(cols.has('category_legacy')).toBe(true);
    const finalRows = await newsByTitle();
    expect(finalRows.get('events')).toBe('servidor');
    expect(finalRows.get('after')).toBe('guias');
  });
});
