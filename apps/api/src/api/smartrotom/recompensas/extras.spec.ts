import { createHash } from 'node:crypto';
import { validate } from './reward';
import { planExtras } from './extras';

const server = '00000000-0000-4000-8000-0000000000aa';
const user = '00000000-0000-4000-8000-000000000001';
const mision = 'ensayo.caja';
const premios = [
  { app: 'pc', tipo: 'app' },
  { clave: 'lector', tipo: 'titulo' },
  { clave: 'papel', tipo: 'objeto' },
  { clave: 'propina', tipo: 'dinero' },
];
function input(items: unknown[] = premios) {
  const huella = createHash('sha256')
    .update(JSON.stringify({ mision, premios: items, version: 1 }))
    .digest('hex');
  return {
    contrato: 'hecho-mision',
    version: 1,
    servidor: server,
    jugador: user,
    campana: 'w2',
    clave: `w2:${user}:${mision}`,
    mision,
    etapa: mision + '.entrega',
    periodo: null,
    terminada_en: 1798700000000,
    regla: { version: 1, premios: items, huella },
  };
}

it('keeps new prizes disabled until the exact rule has been approved', () => {
  const f = validate(input(), server);
  expect(planExtras(f)).toBeNull();
  const entry = {
    huella: f.regla.huella,
    mision,
    campana: f.campana,
    servidor: server,
    premios: [
      { tipo: 'titulo', clave: 'lector', nombre: 'Lector' },
      {
        tipo: 'objeto',
        clave: 'papel',
        nombre: 'Papel',
        item: 'minecraft:paper',
        cantidad: 1,
      },
      { tipo: 'dinero', clave: 'propina', nombre: 'Propina', cantidad: 5 },
    ],
  } as const;
  expect(planExtras(f, [entry])).toEqual(entry.premios);
  for (const patch of [
    { huella: 'x' },
    { mision: 'otro.caso' },
    { campana: 'otra' },
    { servidor: user },
  ])
    expect(planExtras(f, [{ ...entry, ...patch }])).toBeNull();
  expect(planExtras(f, [entry, entry])).toBeNull();
  expect(planExtras({ ...f, periodo: 'D2027-01-01' }, [entry])).toBeNull();
});
it('rejects item data and monetary amounts supplied by a caller', () => {
  for (const items of [
    [...premios, premios[1]],
    [{ ...premios[3], cantidad: 5 }],
    [{ ...premios[2], item: 'minecraft:paper' }],
    [{ clave: '../objeto', tipo: 'objeto' }],
  ])
    expect(() => validate(input(items), server)).toThrow();
});
import * as extras from './extras';
import { deliver, type DB } from './ledger';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import type { SQL } from 'drizzle-orm';

describe('new prizes on the receipt transaction', () => {
  afterEach(() => jest.restoreAllMocks());
  function setup() {
    const dialect = new MySqlDialect();
    const writes: string[] = [];
    let prior: unknown[] = [];
    const tx = {
      async execute(query: SQL) {
        const { sql } = dialect.sqlToQuery(query);
        if (sql.startsWith('INSERT')) {
          writes.push(sql);
          return [[]];
        }
        if (sql.includes('FROM rotom_users')) return [[{ uuid: user }]];
        if (sql.includes('SELECT premio,estado')) return [prior];
        if (sql.includes('FROM rotom_notifications'))
          return [[{ id: 7, createdAt: new Date() }]];
        if (sql.includes('FROM rotom_apps'))
          return [[{ id: 9, clave: 'pc', name: 'PC', url: null }]];
        return [[]];
      },
    };
    const db = {
      execute: tx.execute,
      transaction: async (work: (t: typeof tx) => Promise<unknown>) => {
        const n = writes.length;
        try {
          return await work(tx);
        } catch (e) {
          writes.splice(n);
          throw e;
        }
      },
    } as unknown as DB;
    const bank = {
      resolveMintAccounts: jest
        .fn()
        .mockResolvedValue({ fromAccountId: 1, toAccountId: 2 }),
      mintRewardInTransaction: jest
        .fn()
        .mockResolvedValue({ transactionId: 1, replayed: false }),
      pushBalanceToGame: jest.fn().mockResolvedValue(undefined),
    };
    return {
      tx,
      db,
      writes,
      bank,
      setPrior: (v: unknown[]) => {
        prior = v;
      },
    };
  }
  function approve() {
    jest.spyOn(extras, 'planExtras').mockReturnValue([
      { tipo: 'titulo', clave: 'lector', nombre: 'Lector' },
      {
        tipo: 'objeto',
        clave: 'papel',
        nombre: 'Papel',
        item: 'minecraft:paper',
        cantidad: 1,
      },
      { tipo: 'dinero', clave: 'propina', nombre: 'Propina', cantidad: 5 },
    ]);
  }
  it('holds the complete mixed receipt until approved', async () => {
    const { db, writes, bank } = setup();
    expect((await deliver(db, input(), server, bank)).result.lineas).toEqual(
      [],
    );
    expect(writes).toEqual([]);
    expect(bank.resolveMintAccounts).not.toHaveBeenCalled();
  });
  it('preserves order and replays without another payment or item', async () => {
    approve();
    const { db, writes, bank, setPrior, tx } = setup();
    const fact = input();
    const first = await deliver(db, fact, server, bank);
    expect(first.notification?.extras).toEqual([
      { tipo: 'titulo', nombre: 'Lector', previo: false },
      { tipo: 'objeto', nombre: 'Papel', cantidad: 1, estado: 'pendiente' },
      { tipo: 'dinero', cantidad: 5 },
    ]);
    expect(JSON.stringify(first.notification)).not.toContain('minecraft:paper');
    expect(first.result.lineas.map((x) => x.premio)).toEqual([
      'app:pc',
      'titulo:lector',
      'objeto:papel',
      'dinero:propina',
    ]);
    expect(bank.mintRewardInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ amount: 5 }),
    );
    expect(
      writes.filter((s) => s.includes('INSERT INTO rotom_inventory')),
    ).toHaveLength(1);
    expect(
      writes.filter((s) => s.includes('INSERT INTO reward_deliveries')),
    ).toHaveLength(4);
    setPrior(
      first.result.lineas.map((row) => ({ ...row, huella: fact.regla.huella })),
    );
    const n = writes.length;
    expect((await deliver(db, fact, server, bank)).result).toEqual(
      first.result,
    );
    expect(writes).toHaveLength(n);
    expect(bank.resolveMintAccounts).toHaveBeenCalledTimes(1);
    expect(bank.mintRewardInTransaction).toHaveBeenCalledTimes(1);
    expect(bank.pushBalanceToGame).toHaveBeenCalledTimes(1);
  });
  it('PT-36 replays the committed rows when the first reply is lost', async () => {
    approve();
    const { db, bank, tx, writes, setPrior } = setup();
    const fact = input();
    const dialect = new MySqlDialect();
    const inserted: unknown[] = [];
    const execute = tx.execute;
    jest.spyOn(tx, 'execute').mockImplementation(async (query: SQL) => {
      const { sql, params } = dialect.sqlToQuery(query);
      if (sql.startsWith('INSERT INTO reward_deliveries')) {
        const [
          clave,
          premio,
          posicion,
          estado,
          servidor,
          uuid,
          mision,
          ,
          ,
          huella,
        ] = params;
        expect({ clave, servidor, uuid, mision }).toEqual({
          clave: fact.clave,
          servidor: server,
          uuid: user,
          mision: fact.mision,
        });
        expect(posicion).toBe(inserted.length);
        inserted.push({ premio, estado, huella });
      }
      return execute(query);
    });
    bank.pushBalanceToGame.mockImplementationOnce(async () => {
      // The bank and the four receipt rows already committed on this path.
      expect(bank.mintRewardInTransaction).toHaveBeenCalledTimes(1);
      expect(inserted).toHaveLength(4);
      setPrior(inserted);
      throw new Error('lost after commit');
    });
    await expect(deliver(db, fact, server, bank)).rejects.toThrow(
      'lost after commit',
    );
    const n = writes.length;
    const attempts = await Promise.all(
      Array.from({ length: 5 }, () => deliver(db, fact, server, bank)),
    );
    for (const retry of attempts) {
      expect(retry.result.lineas.map((line) => line.premio)).toEqual([
        'app:pc',
        'titulo:lector',
        'objeto:papel',
        'dinero:propina',
      ]);
      expect(retry.notification).toBeUndefined();
    }
    expect(writes).toHaveLength(n);
    expect(bank.resolveMintAccounts).toHaveBeenCalledTimes(1);
    expect(bank.mintRewardInTransaction).toHaveBeenCalledTimes(1);
    expect(bank.pushBalanceToGame).toHaveBeenCalledTimes(1);
  });

  it('holds without accounts and rolls back if the bank rejects the payment', async () => {
    approve();
    const { db, writes, bank } = setup();
    bank.resolveMintAccounts.mockResolvedValueOnce(null);
    expect((await deliver(db, input(), server, bank)).result.lineas).toEqual(
      [],
    );
    expect(writes).toEqual([]);
    bank.mintRewardInTransaction.mockRejectedValueOnce(new Error('offline'));
    await expect(deliver(db, input(), server, bank)).rejects.toThrow('offline');
    expect(writes).toEqual([]);
    expect(bank.pushBalanceToGame).not.toHaveBeenCalled();
  });
});
