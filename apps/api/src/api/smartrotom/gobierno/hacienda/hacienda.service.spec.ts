import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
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
    listMultas: jest.fn(async () => ({ items: [], total: 0 })),
    createMulta: jest.fn().mockRejectedValue(new Error(REACHED)),
    updateMulta: jest.fn().mockRejectedValue(new Error(REACHED)),
    appealedMultaIds: jest.fn(async () => new Set<number>()),
    lastReminderAt: jest.fn(async (): Promise<Date | null> => null),
    appendTimelineNote: jest.fn(async () => undefined),
  };
  const people = { findUsernames: jest.fn(async () => new Map()) };
  const auditoria = { log: jest.fn(async () => undefined) };
  const sockets = { emit: jest.fn() };
  const notices = { notify: jest.fn() };

  const service = new HaciendaService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    people as any,
    auditoria as any,
    treasury as any,
    sockets as any,
    notices as any,
  );
  return {
    service,
    treasury,
    repo,
    auditoria,
    notices,
    balance: () => balance,
    multa,
  };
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

// ---- Issuer from the session, cap, cancel rules, self-scope ----

describe('HaciendaService — rank rules', () => {
  const officerActor: ActorContext = { serverAuthed: false, mcUuid: OFFICER };
  const base = { playerUuid: PLAYER, amount: 100, reason: 'speeding' };

  it('createMulta over the 5000 cap is 400 and writes nothing', async () => {
    const { service, repo } = build();
    const err = await service
      .createMulta({ ...base, amount: 5001 } as any, officerActor)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.createMulta).not.toHaveBeenCalled();
  });

  it('createMulta at exactly 5000 reaches the write', async () => {
    const { service, repo } = build();
    await expect(
      service.createMulta({ ...base, amount: 5000 } as any, officerActor),
    ).rejects.toThrow(REACHED);
    expect(repo.createMulta).toHaveBeenCalledTimes(1);
  });

  it('createMulta records the session officer as issuer when the body omits it', async () => {
    const { service, repo } = build();
    await expect(
      service.createMulta(base as any, officerActor),
    ).rejects.toThrow(REACHED);
    expect(repo.createMulta.mock.calls[0][0].issuedBy).toBe(OFFICER);
  });

  it('createMulta with another officer in issuedBy is 403 and writes nothing', async () => {
    const { service, repo } = build();
    const err = await service
      .createMulta({ ...base, issuedBy: 'someone-else' } as any, officerActor)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect((err as any).getResponse().code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.createMulta).not.toHaveBeenCalled();
  });

  it('cancelMulta needs a written reason of 6 or more characters', async () => {
    const { service, repo } = build();
    const err = await service
      .cancelMulta(7, { reason: 'corto' } as any, OFFICER)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.findMulta).not.toHaveBeenCalled();
  });

  it('cancelMulta refuses a paid fine (refunds go through an upheld appeal)', async () => {
    const { service, multa } = build();
    multa.status = 'paid';
    const err = await service
      .cancelMulta(7, { reason: 'motivo largo' } as any, OFFICER)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(400);
  });

  it('cancelMulta with another officer in actorUuid is 403', async () => {
    const { service } = build();
    const err = await service
      .cancelMulta(
        7,
        { reason: 'motivo largo', actorUuid: 'someone-else' } as any,
        OFFICER,
      )
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
  });

  it('listMultas: a citizen must ask for their own fines', async () => {
    const { service, repo } = build();
    const viewer = { mcUuid: PLAYER, roles: [] as string[] };
    const err = await service
      .listMultas({ player: 'other-player' } as any, viewer)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    const noFilter = await service
      .listMultas({} as any, viewer)
      .catch((e: unknown) => e);
    expect((noFilter as any).getStatus()).toBe(403);
    expect(repo.listMultas).not.toHaveBeenCalled();
  });

  it('listMultas: a citizen reading their own fines is allowed', async () => {
    const { service, repo } = build();
    await service.listMultas({ player: PLAYER } as any, {
      mcUuid: PLAYER,
      roles: [],
    });
    expect(repo.listMultas).toHaveBeenCalledTimes(1);
  });

  it('listMultas: an Agente reads any fine list', async () => {
    const { service, repo } = build();
    await service.listMultas({} as any, {
      mcUuid: OFFICER,
      roles: [USER_ROLES.WINGULL2_GOBIERNO],
    });
    expect(repo.listMultas).toHaveBeenCalledTimes(1);
  });
});

describe('HaciendaService — due dates (RF-37)', () => {
  it('createMulta stores expiresAt seven days after issue and notices the player', async () => {
    const { service, repo, notices, multa } = build();
    repo.createMulta.mockReset();
    repo.createMulta.mockResolvedValue({ ...multa, id: 7 } as never);
    const before = Date.now();
    await service.createMulta(
      { playerUuid: PLAYER, amount: 100, reason: 'x' } as any,
      { serverAuthed: false, mcUuid: OFFICER },
    );
    const sent = (repo.createMulta.mock.calls[0] as any[])[0].expiresAt as Date;
    const week = 7 * 24 * 60 * 60 * 1000;
    expect(sent.getTime()).toBeGreaterThanOrEqual(before + week);
    expect(sent.getTime()).toBeLessThanOrEqual(Date.now() + week);
    expect(notices.notify).toHaveBeenCalledWith(
      PLAYER,
      expect.objectContaining({ link: expect.stringContaining('?id=') }),
    );
  });

  it('a pending fine past its due date is overdue; appealed or undated ones are not', async () => {
    const past = new Date(Date.now() - 1000);
    const a = build();
    (a.multa as any).expiresAt = past;
    expect((await a.service.getMulta(7)).overdue).toBe(true);

    const b = build();
    (b.multa as any).expiresAt = past;
    b.repo.appealedMultaIds.mockResolvedValue(new Set([7]));
    expect((await b.service.getMulta(7)).overdue).toBe(false);

    const c = build();
    expect((await c.service.getMulta(7)).overdue).toBe(false);
  });
});

describe('HaciendaService.remindMulta (RF-38)', () => {
  it('records the reminder, a timeline line and a notice to the player', async () => {
    const { service, repo, auditoria, notices } = build();
    await service.remindMulta(7, OFFICER);
    expect(auditoria.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'remind', target: 'multa M-7' }),
    );
    expect(repo.appendTimelineNote).toHaveBeenCalledWith(
      7,
      OFFICER,
      'Recordatorio de pago enviado',
    );
    expect(notices.notify).toHaveBeenCalledWith(PLAYER, expect.anything());
  });

  it('is refused within one hour of the last reminder and allowed after', async () => {
    const { service, repo, notices } = build();
    repo.lastReminderAt.mockResolvedValue(new Date(Date.now() - 30 * 60_000));
    await expect(service.remindMulta(7, OFFICER)).rejects.toThrow(
      'within the last hour',
    );
    expect(notices.notify).not.toHaveBeenCalled();
    repo.lastReminderAt.mockResolvedValue(new Date(Date.now() - 61 * 60_000));
    await expect(service.remindMulta(7, OFFICER)).resolves.toBeDefined();
  });

  it('is refused once the fine is no longer pending', async () => {
    const { service, multa } = build();
    multa.status = 'paid';
    await expect(service.remindMulta(7, OFFICER)).rejects.toThrow(
      'already paid',
    );
  });
});

// The Treasury pays out through the same keyed ledger: a repeat of one request pays once, and the
// balance is checked before any money moves.
function buildPagos(startBalance = 1000) {
  let balance = startBalance;
  const ledger = new Map<string, number>();
  let nextTx = 1;
  const treasury = {
    getBalance: jest.fn(async () => balance),
    debitDetailed: jest.fn(
      async (
        _uuid: string,
        amount: number,
        _type: TransactionType,
        _reason: string,
        key?: string,
      ) => {
        if (key && ledger.has(key)) {
          return { txId: ledger.get(key) as number, replayed: true };
        }
        if (amount > balance) {
          throw new BadRequestException('Insufficient balance');
        }
        balance -= amount;
        const id = nextTx++;
        if (key) ledger.set(key, id);
        return { txId: id, replayed: false };
      },
    ),
  };
  const people = {
    findUsernames: jest.fn(async (uuids: string[]) =>
      uuids.includes(PLAYER) ? new Map([[PLAYER, 'Ash']]) : new Map(),
    ),
  };
  const auditoria = { log: jest.fn(async () => undefined) };
  const notices = { notify: jest.fn() };
  const service = new HaciendaService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    {} as any,
    people as any,
    auditoria as any,
    treasury as any,
    { emit: jest.fn() } as any,
    notices as any,
  );
  return { service, treasury, auditoria, notices, balance: () => balance };
}

const KEY = '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365';
const pago = (over: Record<string, unknown> = {}) => ({
  payeeUuid: PLAYER,
  concept: 'Subvención obra',
  amount: 300,
  requestKey: KEY,
  ...over,
});

describe('HaciendaService.createPago', () => {
  it('pays the player from the Treasury with a per-request key, audits and notifies', async () => {
    const { service, treasury, auditoria, notices, balance } = buildPagos();
    const out = await service.createPago(pago() as any, OFFICER);
    expect(treasury.debitDetailed).toHaveBeenCalledWith(
      PLAYER,
      300,
      TransactionType.TRANSFERENCIA,
      'Subvención obra',
      `pago:${KEY}`,
    );
    expect(out).toMatchObject({ txId: 1, amount: 300, balanceAfter: 700 });
    expect(balance()).toBe(700);
    expect(auditoria.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'pago', dep: 'hacienda' }),
    );
    expect(notices.notify).toHaveBeenCalledWith(PLAYER, expect.anything());
  });

  it('refuses an amount above the balance with the Tesorería message and moves nothing', async () => {
    const { service, auditoria, notices, balance } = buildPagos(100);
    await expect(
      service.createPago(pago({ amount: 101 }) as any, OFFICER),
    ).rejects.toMatchObject({
      response: {
        userMessage: 'La Tesorería no tiene saldo para este pago.',
      },
    });
    expect(balance()).toBe(100);
    expect(auditoria.log).not.toHaveBeenCalled();
    expect(notices.notify).not.toHaveBeenCalled();
  });

  it('a replay after the balance dropped returns the first txId and pays nothing more', async () => {
    const { service, treasury, balance } = buildPagos(500);
    const first = await service.createPago(pago() as any, OFFICER);
    // Another payment drains the Treasury below the first amount.
    await service.createPago(
      pago({ amount: 150, requestKey: 'other-key' }) as any,
      OFFICER,
    );
    expect(balance()).toBe(50);
    const replay = await service.createPago(pago() as any, OFFICER);
    expect(replay.txId).toBe(first.txId);
    expect(balance()).toBe(50);
    expect(treasury.debitDetailed).toHaveBeenCalledTimes(3);
  });

  it('a replay writes no second audit row and no second notice', async () => {
    const { service, auditoria, notices } = buildPagos();
    const first = await service.createPago(pago() as any, OFFICER);
    const replay = await service.createPago(pago() as any, OFFICER);
    expect(replay).toMatchObject({
      txId: first.txId,
      amount: 300,
      balanceAfter: 700,
    });
    expect(replay.payee.uuid).toBe(PLAYER);
    expect(auditoria.log).toHaveBeenCalledTimes(1);
    expect(notices.notify).toHaveBeenCalledTimes(1);
  });

  it('pays once when the same request is sent twice', async () => {
    const { service, balance } = buildPagos();
    const first = await service.createPago(pago() as any, OFFICER);
    const second = await service.createPago(pago() as any, OFFICER);
    expect(second.txId).toBe(first.txId);
    expect(balance()).toBe(700);
  });

  it('refuses an unknown payee without moving money', async () => {
    const { service, treasury } = buildPagos();
    await expect(
      service.createPago(pago({ payeeUuid: 'nobody' }) as any, OFFICER),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(treasury.debitDetailed).not.toHaveBeenCalled();
  });

  it('refuses a short concept and a non-positive amount', async () => {
    const { service, treasury } = buildPagos();
    await expect(
      service.createPago(pago({ concept: ' ab ' }) as any, OFFICER),
    ).rejects.toThrow('shorter than 4');
    await expect(
      service.createPago(pago({ amount: 0 }) as any, OFFICER),
    ).rejects.toThrow('whole number');
    expect(treasury.debitDetailed).not.toHaveBeenCalled();
  });
});
