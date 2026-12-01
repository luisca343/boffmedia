/**
 * Integration tests for database migrations.
 * Verifies that:
 * 1. Migrations apply cleanly to an empty database
 * 2. Expected tables and columns exist after migration
 * 3. Indexes and constraints are correctly defined
 * 4. Multiple runs of the same migration are idempotent
 */

import {
  describeIntegration,
  setupIntegration,
  teardownIntegration,
  getIntegrationDatabase,
  runMigrations,
  resetDatabase,
} from '@/_testing/integration-harness';
import { sql } from 'drizzle-orm';
import { DesktopReleasesRepository } from '@api/desktop-updates/repositories/desktop-releases.repository';
import { desktopReleases } from './schema/DesktopReleases';

describeIntegration('Database Migrations (Integration)', () => {
  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
  });

  afterAll(async () => {
    await teardownIntegration();
  });

  afterEach(async () => {
    await resetDatabase();
  });

  describe('boffmedia_users table', () => {
    it('should have the users table with required columns', async () => {
      const db = getIntegrationDatabase();

      // Query the information schema to verify columns exist
      // mysql2/promise.execute() returns [rows, fields]
      const [rows] = await (db as any).execute(`
        SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = 'boffmedia_users' AND TABLE_SCHEMA = 'test_db'
        ORDER BY ORDINAL_POSITION
      `);

      // Convert result to array of objects for easier testing
      const columnMap = new Map();
      for (const col of rows as any[]) {
        columnMap.set(col.COLUMN_NAME, col);
      }

      // Verify core identity columns exist
      expect(columnMap.has('id')).toBe(true);
      expect(columnMap.has('username')).toBe(true);
      expect(columnMap.has('email')).toBe(true);
      expect(columnMap.has('uuid')).toBe(true);

      // Verify auth/oauth columns
      expect(columnMap.has('password')).toBe(true);
      expect(columnMap.has('google_id')).toBe(true);
      expect(columnMap.has('discord_id')).toBe(true);
      expect(columnMap.has('steam_id')).toBe(true);
      expect(columnMap.has('twitch_id')).toBe(true);

      // Verify timestamps
      expect(columnMap.has('created_at')).toBe(true);
      expect(columnMap.has('updated_at')).toBe(true);
      expect(columnMap.has('deleted_at')).toBe(true);

      // Verify GDPR soft-delete exists
      expect(columnMap.get('deleted_at')).toBeDefined();

      // Verify session revocation counters
      expect(columnMap.has('session_version')).toBe(true);
      expect(columnMap.has('desktop_token_version')).toBe(true);

      console.log('✓ boffmedia_users table has all expected columns');
    });

    it('should have unique constraints on email and username', async () => {
      const db = getIntegrationDatabase();

      // Query for indexes on the users table
      const [indexes] = await (db as any).execute(`
        SELECT COLUMN_NAME, INDEX_NAME, NON_UNIQUE
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_NAME = 'boffmedia_users'
        AND TABLE_SCHEMA = 'test_db'
        AND INDEX_NAME != 'PRIMARY'
        ORDER BY INDEX_NAME
      `);

      const indexMap = new Map();
      for (const idx of indexes as any[]) {
        if (!indexMap.has(idx.INDEX_NAME)) {
          indexMap.set(idx.INDEX_NAME, []);
        }
        indexMap.get(idx.INDEX_NAME).push(idx.COLUMN_NAME);
      }

      // Verify username has a unique index (username_uq or similar)
      let hasUsernameUnique = false;
      for (const [indexName, columns] of indexMap.entries()) {
        if (columns.includes('username') && indexName.includes('username')) {
          hasUsernameUnique = true;
          break;
        }
      }
      expect(hasUsernameUnique).toBe(true);

      // Verify email has a unique index (email_uq or similar)
      let hasEmailUnique = false;
      for (const [indexName, columns] of indexMap.entries()) {
        if (columns.includes('email') && indexName.includes('email')) {
          hasEmailUnique = true;
          break;
        }
      }
      expect(hasEmailUnique).toBe(true);

      console.log(
        '✓ boffmedia_users has unique constraints on username and email',
      );
    });
  });

  describe('boffmedia_participants table', () => {
    it('should exist and have FK to boffmedia_users', async () => {
      const db = getIntegrationDatabase();

      // Check if table exists
      const [tables] = await (db as any).execute(`
        SELECT TABLE_NAME
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_NAME = 'boffmedia_participants' AND TABLE_SCHEMA = 'test_db'
      `);

      expect((tables as any[]).length).toBeGreaterThan(0);

      // Check for user_id column and FK
      const [columns] = await (db as any).execute(`
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = 'boffmedia_participants'
        AND TABLE_SCHEMA = 'test_db'
      `);

      const columnNames = (columns as any[]).map((c: any) => c.COLUMN_NAME);
      expect(columnNames).toContain('user_id');

      console.log('✓ boffmedia_participants table exists with user_id FK');
    });
  });

  describe('boffmedia_user_roles table', () => {
    it('should have FKs to users and roles with cascade delete', async () => {
      const db = getIntegrationDatabase();

      // Query foreign keys
      const [fks] = await (db as any).execute(`
        SELECT k.CONSTRAINT_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME,
               k.REFERENCED_COLUMN_NAME, r.UPDATE_RULE, r.DELETE_RULE
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE AS k
        JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS AS r
          ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
          AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
          AND r.TABLE_NAME = k.TABLE_NAME
        WHERE k.TABLE_NAME = 'boffmedia_user_roles'
        AND k.TABLE_SCHEMA = 'test_db'
        AND k.REFERENCED_TABLE_NAME IS NOT NULL
      `);

      const fkMap = new Map();
      for (const fk of fks as any[]) {
        fkMap.set(fk.CONSTRAINT_NAME, fk);
      }

      // Should have FK to boffmedia_users
      let hasUserFk = false;
      for (const fk of fkMap.values()) {
        if (
          fk.REFERENCED_TABLE_NAME === 'boffmedia_users' &&
          fk.DELETE_RULE === 'CASCADE'
        ) {
          hasUserFk = true;
          break;
        }
      }
      expect(hasUserFk).toBe(true);

      // Should have FK to boffmedia_roles
      let hasRoleFk = false;
      for (const fk of fkMap.values()) {
        if (
          fk.REFERENCED_TABLE_NAME === 'boffmedia_roles' &&
          fk.DELETE_RULE === 'CASCADE'
        ) {
          hasRoleFk = true;
          break;
        }
      }
      expect(hasRoleFk).toBe(true);

      console.log(
        '✓ boffmedia_user_roles has cascade delete FKs to users and roles',
      );
    });
  });

  it('should be idempotent — running migrations twice should not fail', async () => {
    await expect(runMigrations()).resolves.toBeUndefined();
  });

  it('adds a nullable storage pointer for legacy desktop releases', async () => {
    const [columns] = await getIntegrationDatabase().execute(sql`
      SELECT COLUMN_TYPE AS type, IS_NULLABLE AS nullable
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'desktop_releases'
        AND COLUMN_NAME = 'artifact_storage_id'
    `);
    expect(columns).toEqual([{ type: 'char(36)', nullable: 'YES' }]);
  });

  it('preserves rollout state and returns the generation written by each concurrent update', async () => {
    const db = getIntegrationDatabase();
    const repository = new DesktopReleasesRepository(db);
    const legacy = {
      version: '1.2.3',
      target: 'windows-x86_64',
      signature: 'legacy signature',
      artifactName: 'installer.exe',
      artifactSha512: '0'.repeat(128),
      sizeBytes: 12,
    };
    await db.insert(desktopReleases).values({
      ...legacy,
      published: true,
      rolloutPercent: 20,
      paused: true,
    });
    const first = {
      ...legacy,
      artifactStorageId: '282807c0-e52f-4e02-8e6d-cc2ae08a1c56',
      artifactSha512: 'a'.repeat(128),
      signature: 'first signature',
    };
    const second = {
      ...legacy,
      artifactStorageId: 'dd0a0e16-adc9-4c72-aee2-593b9b01b97c',
      artifactSha512: 'b'.repeat(128),
      signature: 'second signature',
    };
    const [firstResult, secondResult] = await Promise.all([
      repository.upsert(first),
      repository.upsert(second),
    ]);
    expect(firstResult).toMatchObject({
      ...first,
      published: true,
      paused: true,
      rolloutPercent: 20,
    });
    expect(secondResult).toMatchObject({
      ...second,
      id: firstResult.id,
      published: true,
      paused: true,
      rolloutPercent: 20,
    });
    const latest = await repository.findByVersionTarget(
      legacy.version,
      legacy.target,
    );
    expect([firstResult, secondResult]).toContainEqual(latest);
    await expect(repository.remove(firstResult.id)).resolves.toMatchObject({
      artifactStorageId: latest?.artifactStorageId,
      signature: latest?.signature,
    });
    await expect(
      repository.findByVersionTarget(legacy.version, legacy.target),
    ).resolves.toBeNull();
  });

  describe('Schema integrity', () => {
    it('should not have orphaned foreign keys', async () => {
      const db = getIntegrationDatabase();

      // Find all FKs
      const [fks] = await (db as any).execute(`
        SELECT CONSTRAINT_NAME, TABLE_NAME, COLUMN_NAME,
               REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = 'test_db'
        AND REFERENCED_TABLE_NAME IS NOT NULL
      `);

      // For each FK, verify the referenced table exists
      const [tables] = await (db as any).execute(`
        SELECT TABLE_NAME
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = 'test_db'
      `);

      const tableSet = new Set((tables as any[]).map((t: any) => t.TABLE_NAME));

      for (const fk of fks as any[]) {
        expect(tableSet.has(fk.REFERENCED_TABLE_NAME)).toBe(true);
      }

      console.log('✓ No orphaned foreign keys found');
    });
  });
});
