import { download, visible } from './store';
import { changeApp, myApps, availableApps, type DB } from './ledger';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import type { SQL } from 'drizzle-orm';

const base = {
  id: 12,
  name: 'Secret',
  clave: 'secreto',
  url: 'privada',
  active: 1,
};
function scenario(app: typeof base | null, right = false, installed = false) {
  const writes: string[] = [];
  const dialect = new MySqlDialect();
  const tx = {
    async execute(query: SQL) {
      const { sql } = dialect.sqlToQuery(query);
      if (sql.includes('FROM rotom_users')) return [[{ uuid: 'me' }]];
      if (sql.includes('FROM rotom_apps')) return [app ? [app] : []];
      if (sql.includes('FROM rotom_user_app_unlocks'))
        return [right ? [{ app_id: 12 }] : []];
      if (sql.startsWith('SELECT') && sql.includes('FROM rotom_user_apps'))
        return [installed ? [{ app_id: 12, slot: 0 }] : []];
      writes.push(sql);
      return [[]];
    },
  };
  const db = {
    transaction: async (work: (txArg: typeof tx) => Promise<unknown>) =>
      work(tx),
  } as unknown as DB;
  return { writes, go: (add = true) => changeApp(db, 'me', 12, add) };
}
it('denies a direct install of an unearned app without minting a free right', async () => {
  const { go, writes } = scenario(base);
  await expect(go()).rejects.toMatchObject({ status: 403 });
  expect(writes).toEqual([]);
});
it('does not disclose whether the requested id is hidden, disabled or absent', async () => {
  for (const item of [
    null,
    { ...base, active: 0 },
    { ...base, clave: 'pc' },
    { ...base, url: 'pcold' },
  ]) {
    const { go, writes } = scenario(item);
    await expect(go()).rejects.toMatchObject({
      status: 403,
      message: 'Forbidden',
    });
    expect(writes).toEqual([]);
  }
});
it('reinstalls only with an existing right and keeps the right after removal', async () => {
  const a = scenario(base, true);
  await a.go();
  expect(a.writes).toHaveLength(1);
  expect(a.writes[0]).toContain('INSERT INTO rotom_user_apps');
  const b = scenario(base, true, true);
  await b.go(false);
  expect(b.writes).toHaveLength(1);
  expect(b.writes[0]).toContain('DELETE FROM rotom_user_apps');
});
it('keeps the fixed apps on the home screen', async () => {
  for (const clave of ['misiones', 'pasaporte', 'rotomstore']) {
    const { go, writes } = scenario({ ...base, clave }, true, true);
    await expect(go(false)).rejects.toMatchObject({ status: 403 });
    expect(writes).toEqual([]);
  }
});

it('filters private entries and still counts the reserved cells', async () => {
  const rows = [
    { ...base, slot: 0, installed: 1 },
    { ...base, id: 8, clave: 'guias', slot: 1, installed: 1 },
  ];
  const db = {
    execute: jest
      .fn()
      .mockResolvedValueOnce([rows])
      .mockResolvedValueOnce([
        [{ slot: 0 }, { slot: 1 }, { slot: 2 }, { slot: 999 }, { slot: null }],
      ]),
  } as unknown as DB;
  expect(await myApps(db, 'me')).toEqual([
    expect.objectContaining({ id: 12, occupiedSlots: [0, 1, 2] }),
  ]);
  expect(await availableApps(db, 'me')).toEqual([]);
  expect(db.execute).toHaveBeenCalledTimes(2);
});
it('requires an exact downloadable card and cannot override reserved or unfinished apps', async () => {
  const entry = { clave: base.clave, url: base.url, es: 'Ensayo', en: 'Test' };
  expect(download(base, [entry])).toEqual(entry);
  expect(download(base, [entry, entry])).toBeUndefined();
  expect(download({ ...base, url: 'another' }, [entry])).toBeUndefined();
  for (const url of [
    'admin',
    'cinder',
    'equipo',
    'guias',
    'karts',
    '/smartrotom/guias',
    'Administración',
  ]) {
    const item = { ...base, url };
    expect(visible(item)).toBe(false);
    await expect(scenario(item, true).go()).rejects.toMatchObject({
      status: 403,
    });
  }
  for (const url of ['pc', 'pcold', 'rotomstore', '../path'])
    expect(download({ ...base, url }, [{ ...entry, url }])).toBeUndefined();
});
