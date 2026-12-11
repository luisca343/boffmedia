import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { HaciendaService } from './hacienda.service';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';

const PLAYER = 'player-uuid';
const OFFICER = 'officer';
const REACHED = 'reached business logic';

// The game server pays fines on a player's behalf; it carries no identity.
const SERVER: ActorContext = { serverAuthed: true };
// A website session for an account that never linked a Minecraft account.
const NO_IDENTITY: ActorContext = { serverAuthed: false };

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
    issuedByUuid: OFFICER,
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
    createMulta: jest.fn().mockRejectedValue(new Error(REACHED)),
    updateMulta: jest.fn().mockRejectedValue(new Error(REACHED)),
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
    await service.payMulta(7, SERVER);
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

    await Promise.all([
      service.payMulta(7, SERVER),
      service.payMulta(7, SERVER),
    ]);

    expect(balance()).toBe(700);
    expect(multa.status).toBe('paid');
    expect(multa.paidTxId).toBe(1);
  });

  it('rejects a later request once the fine is paid, without charging', async () => {
    const { service, treasury } = build();
    await service.payMulta(7, SERVER);
    await expect(service.payMulta(7, SERVER)).rejects.toThrow('already paid');
    expect(treasury.credit).toHaveBeenCalledTimes(1);
  });
});

describe('HaciendaService — actor without a linked Minecraft account', () => {
  const expectNoIdentity = (err: unknown) => {
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
  };

  it('payMulta: a session without mcUuid is 403 and charges nothing', async () => {
    const { service, treasury } = build();
    expectNoIdentity(
      await service.payMulta(7, NO_IDENTITY).catch((e: unknown) => e),
    );
    expect(treasury.credit).not.toHaveBeenCalled();
  });

  it('payMulta: a linked player paying their own fine is allowed', async () => {
    const { service, treasury } = build();
    await service.payMulta(7, { serverAuthed: false, mcUuid: PLAYER });
    expect(treasury.credit).toHaveBeenCalledTimes(1);
  });

  it('payMulta: the game server is allowed', async () => {
    const { service, treasury } = build();
    await service.payMulta(7, SERVER);
    expect(treasury.credit).toHaveBeenCalledTimes(1);
  });

  const multaDto = {
    playerUuid: PLAYER,
    issuedBy: OFFICER,
    amount: 100,
    reason: 'speeding',
  };

  it('createMulta: a session without mcUuid is 403', async () => {
    const { service, repo } = build();
    expectNoIdentity(
      await service
        .createMulta(multaDto as any, NO_IDENTITY)
        .catch((e: unknown) => e),
    );
    expect(repo.createMulta).not.toHaveBeenCalled();
  });

  it('createMulta: a linked officer issuing as themselves is allowed', async () => {
    const { service } = build();
    await expect(
      service.createMulta(multaDto as any, {
        serverAuthed: false,
        mcUuid: OFFICER,
      }),
    ).rejects.toThrow(REACHED);
  });

  it('createMulta: the game server is allowed', async () => {
    const { service } = build();
    await expect(service.createMulta(multaDto as any, SERVER)).rejects.toThrow(
      REACHED,
    );
  });

  const updateDto = { amount: 200, reason: 'speeding' };

  it('updateMulta: a session without mcUuid is 403', async () => {
    const { service, repo } = build();
    expectNoIdentity(
      await service
        .updateMulta(7, updateDto as any, NO_IDENTITY)
        .catch((e: unknown) => e),
    );
    expect(repo.updateMulta).not.toHaveBeenCalled();
  });

  it('updateMulta: the issuing officer is allowed', async () => {
    const { service } = build();
    await expect(
      service.updateMulta(7, updateDto as any, {
        serverAuthed: false,
        mcUuid: OFFICER,
      }),
    ).rejects.toThrow(REACHED);
  });

  it('updateMulta: the game server is allowed', async () => {
    const { service } = build();
    await expect(
      service.updateMulta(7, updateDto as any, SERVER),
    ).rejects.toThrow(REACHED);
  });
});
