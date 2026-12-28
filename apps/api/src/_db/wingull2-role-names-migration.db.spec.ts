import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createConnection, Connection, RowDataPacket } from 'mysql2/promise';
import {
  describeIntegration,
  getIntegrationDatabaseConfig,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { LEGACY_ROLE_NAMES } from '@api/_utils/auth/roles.constants';

// Migration 0053 gives the roles of the world the WINGULL2_ prefix. Runs on the disposable Testcontainers MySQL only.

const read = (dir: string, file: string) =>
  readFileSync(join(process.cwd(), 'drizzle', dir, file), 'utf8');

const up = read('migrations', '0053_wingull2_role_names.sql');
const down = read('rollback', '0053_wingull2_role_names.down.sql');
const upStatements = up.split('--> statement-breakpoint');
const downStatements = down
  .split('\n')
  .filter((line) => !line.startsWith('--'))
  .join('\n')
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean);

const OLD = Object.keys(LEGACY_ROLE_NAMES);
const NEW = Object.values(LEGACY_ROLE_NAMES);

describeIntegration('Role names migration 0053 (MySQL)', () => {
  let conn: Connection;
  const users: number[] = [];

  const run = async (statements: string[]) => {
    for (const statement of statements) await conn.query(statement);
  };
  const roles = async () => {
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT id, name FROM boffmedia_roles',
    );
    return new Map(rows.map((r) => [r.name as string, r.id as number]));
  };
  const held = async (userId: number) => {
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT r.name FROM boffmedia_user_roles ur JOIN boffmedia_roles r ON r.id = ur.role_id WHERE ur.user_id = ? ORDER BY r.name',
      [userId],
    );
    return rows.map((r) => r.name as string);
  };
  const addRoles = (names: readonly string[]) =>
    conn.query('INSERT INTO boffmedia_roles (name) VALUES ?', [
      names.map((n) => [n]),
    ]);
  const give = (userId: number, name: string) =>
    conn.query(
      'INSERT INTO boffmedia_user_roles (user_id, role_id) SELECT ?, id FROM boffmedia_roles WHERE name = ?',
      [userId, name],
    );

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    const config = getIntegrationDatabaseConfig();
    conn = await createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
    });
    for (const name of ['role-names-a', 'role-names-b']) {
      const [result] = await conn.query(
        'INSERT INTO boffmedia_users (username, email, password) VALUES (?, ?, ?)',
        [name, `${name}@example.com`, 'x'],
      );
      users.push((result as { insertId: number }).insertId);
    }
  });

  afterAll(async () => {
    await conn?.end();
    await teardownIntegration();
  });

  beforeEach(async () => {
    await conn.query('DELETE FROM boffmedia_user_roles');
    await conn.query('DELETE FROM boffmedia_roles');
  });

  it('renames the rows in place, keeps every holder and leaves the other roles alone', async () => {
    await addRoles(['BOFF_ADMIN', ...OLD]);
    const before = await roles();
    for (const name of ['BOFF_ADMIN', ...OLD]) await give(users[0], name);
    await give(users[1], 'GOB_AGENTE');

    await run(upStatements);

    const after = await roles();
    expect([...after.keys()].sort()).toEqual(['BOFF_ADMIN', ...NEW].sort());
    for (const old of OLD) {
      expect(after.get(LEGACY_ROLE_NAMES[old])).toBe(before.get(old));
    }
    expect(await held(users[0])).toEqual(['BOFF_ADMIN', ...NEW].sort());
    expect(await held(users[1])).toEqual(['WINGULL2_AGENTE']);
  });

  it('moves the holders without repeating them when the new row was already there', async () => {
    await addRoles([...OLD, ...NEW]);
    const before = await roles();
    await give(users[0], 'ROTOM_ADMIN');
    await give(users[1], 'ROTOM_ADMIN');
    await give(users[1], 'WINGULL2_ADMIN');

    await run(upStatements);

    const after = await roles();
    expect([...after.keys()].sort()).toEqual([...NEW].sort());
    expect(after.get('WINGULL2_ADMIN')).toBe(before.get('WINGULL2_ADMIN'));
    expect(await held(users[0])).toEqual(['WINGULL2_ADMIN']);
    expect(await held(users[1])).toEqual(['WINGULL2_ADMIN']);
  });

  it('changes nothing the second time, or on a base without those roles', async () => {
    await run(upStatements);
    expect((await roles()).size).toBe(0);

    await addRoles(OLD);
    await give(users[0], 'GOBIERNO');
    await run(upStatements);
    const once = await roles();
    await run(upStatements);
    expect(await roles()).toEqual(once);
    expect(await held(users[0])).toEqual(['WINGULL2_GOBIERNO']);
  });

  it('the down script gives the old names back and knows the hash of the migration', async () => {
    await addRoles(NEW);
    await give(users[0], 'WINGULL2_ALCALDE');
    await run(downStatements);
    expect([...(await roles()).keys()].sort()).toEqual([...OLD].sort());
    expect(await held(users[0])).toEqual(['GOB_ALCALDE']);
    expect(down).toContain(createHash('sha256').update(up).digest('hex'));
  });
});
