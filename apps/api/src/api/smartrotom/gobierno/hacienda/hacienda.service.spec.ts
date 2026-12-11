import { HaciendaService } from './hacienda.service';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';

const PLAYER = 'player-uuid';

// A fine is paid through a ledger that, like the real one, replays an idempotency key instead
// of charging again; the repository fake mimics the conditional update on status.
function build() {
  let balance = 1000;
  const ledger = new Map<string, number>();
  let nextTx = 1;
  const multa = {
    id: 7,
    code: 'M-7',
    playerUuid: PLAYER,
    issuedByUuid: 'officer',
    amount: 300,
    reason: 'speeding',
    status: 'pending',
    denunciaId: null,
    paidTxId: null as number | null,
    paidAt: null as Date | null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const treasury = {
    credit: jest.fn(
      async (
        _uuid: string,
        amount: number,
        _type: TransactionType,
        _reason: string,
        key?: string,
      ) => {
        // Yield so two concurrent callers interleave exactly like two requests would.
        await Promise.resolve();
        if (key && ledger.has(key)) return ledger.get(key) as number;
        balance -= amount;
        const id = nextTx++;
        if (key) ledger.set(key, id);
        return id;
      },
    ),
  };
  const repo = {
    findMulta: jest.fn(async () => ({ ...multa })),
    payMulta: jest.fn(async (_id: number, paidTxId: number) => {
      if (multa.status === 'pending') {
        multa.status = 'paid';
        multa.paidTxId = paidTxId;
        multa.paidAt = new Date();
      }
      return { ...multa };
    }),
  };
  const people = { findUsernames: jest.fn(async () => new Map()) };
  const auditoria = { log: jest.fn(async () => undefined) };
  const sockets = { emit: jest.fn() };

  const service = new HaciendaService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    people as any,
    auditoria as any,
    treasury as any,
    sockets as any,
  );
  return { service, treasury, repo, balance: () => balance, multa };
}

describe('HaciendaService.payMulta', () => {
  it('charges the fine with a per-fine idempotency key', async () => {
    const { service, treasury } = build();
    await service.payMulta(7);
    expect(treasury.credit).toHaveBeenCalledWith(
      PLAYER,
      300,
      TransactionType.MULTA,
      expect.any(String),
      'multa:7',
    );
  });

  it('charges once when two requests race past the status check', async () => {
    const { service, balance, multa } = build();

    await Promise.all([service.payMulta(7), service.payMulta(7)]);

    expect(balance()).toBe(700);
    expect(multa.status).toBe('paid');
    expect(multa.paidTxId).toBe(1);
  });

  it('rejects a later request once the fine is paid, without charging', async () => {
    const { service, treasury } = build();
    await service.payMulta(7);
    await expect(service.payMulta(7)).rejects.toThrow('already paid');
    expect(treasury.credit).toHaveBeenCalledTimes(1);
  });
});
