import { StarbankTransactionRepository } from './starbank-transaction.repository';
import { TransactionType } from '../enums/transaction-type.enum';
import { AccountType } from '../enums/account-type.enum';

const acct = (id: number, balance: number) => ({
  id,
  balance,
  type: AccountType.SECONDARY,
  archivedAt: null,
});

/** createLocked on a stubbed transaction: the order of the guard calls is what is asserted. */
describe('StarbankTransactionRepository.createLocked — actor gate', () => {
  const calls: string[] = [];
  let inserted: Record<string, unknown> | undefined;
  let repo: any;
  let tx: any;

  const data = (extra: Record<string, unknown> = {}) => ({
    from: 1,
    to: 2,
    amount: 50,
    reason: 'x',
    type: TransactionType.TRANSFERENCIA,
    ...extra,
  });

  beforeEach(() => {
    calls.length = 0;
    inserted = undefined;
    repo = new StarbankTransactionRepository(
      { error: jest.fn() } as never,
      {} as never,
    );
    jest.spyOn(repo, 'lockAccounts').mockImplementation(async () => {
      calls.push('lock');
      return [acct(1, 500), acct(2, 0)];
    });
    jest.spyOn(repo, 'findReplay').mockImplementation(async () => {
      calls.push('replay');
      return undefined;
    });
    jest.spyOn(repo, 'assertActorMayMove').mockImplementation(async () => {
      calls.push('actor');
    });
    tx = {
      update: () => ({
        set: () => ({ where: async () => calls.push('update') }),
      }),
      insert: () => ({
        values: (v: Record<string, unknown>) => {
          inserted = v;
          calls.push('insert');
          return { execute: async () => [{ insertId: 9 }] };
        },
      }),
    };
  });

  it('runs lock, replay lookup, then the actor gate, then writes the ledger row with the actor', async () => {
    const res = await repo.createLocked(tx, data({ actorUuid: 'actor-1' }));
    expect(res).toMatchObject({ success: true, transactionId: 9 });
    expect(calls).toEqual([
      'lock',
      'replay',
      'actor',
      'update',
      'update',
      'insert',
    ]);
    expect(repo.assertActorMayMove).toHaveBeenCalledWith(tx, 1, 'actor-1', 50);
    expect(inserted).toMatchObject({ actorUuid: 'actor-1' });
  });

  it('skips the gate and writes a null actor when none is given (server / system writes)', async () => {
    await repo.createLocked(tx, data());
    expect(repo.assertActorMayMove).not.toHaveBeenCalled();
    expect(inserted).toMatchObject({ actorUuid: null });
  });

  it('does not re-check the actor on an idempotent replay', async () => {
    repo.findReplay.mockImplementation(async () => ({
      success: true,
      transactionId: 3,
    }));
    const res = await repo.createLocked(
      tx,
      data({ actorUuid: 'actor-1', idempotencyKey: 'k' }),
    );
    expect(res).toMatchObject({ transactionId: 3, replayed: true });
    expect(repo.assertActorMayMove).not.toHaveBeenCalled();
    expect(inserted).toBeUndefined();
  });

  it('lets a refusal from the gate abort before any balance moves', async () => {
    repo.assertActorMayMove.mockRejectedValue(new Error('forbidden'));
    await expect(
      repo.createLocked(tx, data({ actorUuid: 'actor-1' })),
    ).rejects.toThrow('forbidden');
    expect(calls).not.toContain('update');
    expect(inserted).toBeUndefined();
  });

  it('createInTransaction forwards the actor to the locked write', async () => {
    const spy = jest
      .spyOn(repo, 'createLocked')
      .mockResolvedValue({ success: true, transactionId: 4 });
    await repo.createInTransaction(
      tx,
      data({ actorUuid: 'actor-1', idempotencyKey: 'k' }),
    );
    expect(spy).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ actorUuid: 'actor-1' }),
    );
  });
});

/** findReplay against a stubbed select: the stored row decides whether a key is a retry. */
describe('StarbankTransactionRepository.findReplay — actor', () => {
  const stored = {
    id: 7,
    to: 2,
    amount: 50,
    reason: 'x',
    type: TransactionType.TRANSFERENCIA,
  };
  const txReturning = (row: Record<string, unknown>) =>
    ({
      select: () => ({
        from: () => ({ where: () => ({ limit: async () => [row] }) }),
      }),
    }) as never;
  const repo: any = new StarbankTransactionRepository(
    { error: jest.fn() } as never,
    {} as never,
  );
  const op = (actorUuid?: string) => ({
    from: 1,
    to: 2,
    amount: 50,
    reason: 'x',
    type: TransactionType.TRANSFERENCIA,
    idempotencyKey: 'ticket-12345',
    actorUuid,
  });

  it('returns the original row when the same actor retries', async () => {
    const res = await repo.findReplay(
      txReturning({ ...stored, actorUuid: 'a1' }),
      op('a1'),
    );
    expect(res).toEqual({ success: true, transactionId: 7 });
  });

  it('refuses the key from a different actor', async () => {
    await expect(
      repo.findReplay(txReturning({ ...stored, actorUuid: 'a1' }), op('a2')),
    ).rejects.toMatchObject({ code: 'BANK_IDEMPOTENCY_CONFLICT' });
  });

  it('refuses an actor-less retry of an actor row, and the reverse', async () => {
    await expect(
      repo.findReplay(txReturning({ ...stored, actorUuid: 'a1' }), op()),
    ).rejects.toThrow();
    await expect(
      repo.findReplay(txReturning({ ...stored, actorUuid: null }), op('a1')),
    ).rejects.toThrow();
  });
});
