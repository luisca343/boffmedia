import { confirmedExtras, parcelKey } from './confirmed';
import type { DB } from './ledger';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import type { SQL } from 'drizzle-orm';
const server = 'server',
  user = 'player',
  key = 'hidden.mission';
const item = {
  tipo: 'objeto',
  clave: 'papel',
  nombre: 'Carta',
  cantidad: 2,
  item: 'minecraft:paper',
};
const row = {
  uuid: user,
  servidor: server,
  clave: key,
  estado: 'concedido',
  premio: 'objeto:papel',
  fecha: 123,
  regla: JSON.stringify({ otorgado: item }),
};
const parcel = {
  id: 6,
  item_data: parcelKey(server, key, row.premio),
  item_id: item.item,
  amount: 2,
  used: 0,
  ocupado: 0,
  recogido: null,
};
function db(rows: unknown[], items: unknown[]) {
  const dialect = new MySqlDialect();
  return {
    execute: jest.fn(async (query: SQL) => {
      const { sql, params } = dialect.sqlToQuery(query);
      expect(params).toContain(user);
      if (sql.includes('reward_deliveries')) {
        expect(params).toContain(server);
        return [rows];
      }
      expect(sql).toContain("source_type='misiones'");
      return [items];
    }),
  } as unknown as DB;
}
it('limits notification enrichment to server-side page references', async () => {
  const source = db([row], [parcel]);
  expect(await confirmedExtras(source, server, user, [])).toEqual([]);
  expect(source.execute).not.toHaveBeenCalled();
  await confirmedExtras(source, server, user, ['page']);
  const query = (source.execute as jest.Mock).mock.calls[0][0];
  const compiled = new MySqlDialect().sqlToQuery(query);
  expect(compiled.params).toContain('page');
  expect(compiled.sql).toContain('SHA2(CONCAT');
});
it('projects only owned receipts without rules, keys, or hidden mission names', async () => {
  const data = await confirmedExtras(
    db(
      [row, { ...row, uuid: 'other' }, { ...row, servidor: 'other' }],
      [parcel],
    ),
    server,
    user,
  );
  expect(data).toEqual([
    {
      ref: expect.stringMatching(/^[a-f0-9]{64}$/),
      fecha: 123,
      lineas: [
        {
          tipo: 'objeto',
          nombre: 'Carta',
          cantidad: 2,
          id: 6,
          estado: 'pendiente',
        },
      ],
    },
  ]);
  const empty = db([], []);
  expect(await confirmedExtras(empty, server, '')).toEqual([]);
  expect(empty.execute).not.toHaveBeenCalled();
});
it('exposes an id only for a unique, unspent and available item', async () => {
  for (const [items, status] of [
    [[{ ...parcel, ocupado: 1 }], 'entregando'],
    [[{ ...parcel, used: 2, recogido: 482 }], 'recogido'],
    [[{ ...parcel, used: 1 }], 'revision'],
    [[parcel, parcel], 'revision'],
    [[], 'revision'],
    [[{ ...parcel, item_data: 'other' }], 'revision'],
  ] as const) {
    const [group] = await confirmedExtras(db([row], [...items]), server, user);
    const line = group.lineas[0];
    expect(line).not.toHaveProperty('id');
    if (status === 'revision') expect(line).toEqual({ tipo: 'revision' });
    else expect(line).toMatchObject({ estado: status });
  }
});
it('merges corrupt rows and omits titles or money until confirmed', async () => {
  const title = {
    ...row,
    premio: 'titulo:lector',
    estado: 'ya_tenido',
    regla: JSON.stringify({
      otorgado: { tipo: 'titulo', clave: 'lector', nombre: 'Lector' },
    }),
  };
  const cash = {
    ...row,
    premio: 'dinero:uno',
    regla: JSON.stringify({
      otorgado: { tipo: 'dinero', clave: 'uno', nombre: 'Saldo', cantidad: 7 },
    }),
  };
  const [g] = await confirmedExtras(
    db(
      [
        title,
        cash,
        { ...cash, estado: 'ya_tenido' },
        { ...title, regla: 'invalid' },
      ],
      [],
    ),
    server,
    user,
  );
  expect(g.lineas).toEqual([
    { tipo: 'titulo', nombre: 'Lector', previo: true },
    { tipo: 'dinero', cantidad: 7 },
    { tipo: 'revision' },
  ]);
});
