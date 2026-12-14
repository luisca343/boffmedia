import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UrbanismoService } from '../urbanismo.service';
import {
  SETTLE_SYSTEM_ACTOR,
  SubastaSettlementService,
} from './subasta-settlement.service';

const LEADER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';
const SOMEONE = 'dddddddd-4444-4444-8444-dddddddddddd';
const NOW = new Date('2026-12-14T12:00:00Z');
const PAST = new Date('2026-12-14T11:00:00Z');
const FUTURE = new Date('2026-12-15T12:00:00Z');

type Sub = {
  id: number;
  code: string;
  regionId: string;
  town: string;
  number: number;
  startBid: number;
  currentBid: number;
  bidderUuid: string | null;
  bids: number;
  status: string;
  endsAt: Date;
  settledTxId: number | null;
  updatedAt: Date;
};
type Hist = {
  id: number;
  regionId: string;
  newOwnerUuid: string | null;
  reason: string | null;
  changedAt: Date;
};

// An in-memory stand-in that keeps the two properties the money logic leans on: the close is a
// conditional update (only one caller gets `true`) and the charge is idempotent per key.
function world(over: Partial<Sub> = {}, balance = 50000) {
  const sub: Sub = {
    id: 8,
    code: 'SUB-ABC',
    regionId: 'pueblo__parcela_3',
    town: 'pueblo',
    number: 3,
    startBid: 1000,
    currentBid: 21000,
    bidderUuid: LEADER,
    bids: 4,
    status: 'live',
    endsAt: PAST,
    settledTxId: null,
    updatedAt: PAST,
    ...over,
  };
  const history: Hist[] = [];
  const parcela: { status?: string } = {};
  const charges = new Map<string, number>();
  let money = balance;
  let ledgerId = 100;

  const repo = {
    findSubasta: jest.fn(async (id: number) =>
      id === sub.id ? { ...sub } : null,
    ),
    fenceSubasta: jest.fn(async (_id: number, now: Date) => {
      if (sub.status === 'live' && sub.endsAt > now) sub.endsAt = now;
    }),
    closeSubastaIfLive: jest.fn(
      async (
        _id: number,
        tx: number | null,
        expected: { bidderUuid: string | null; bids: number },
        now: Date,
      ) => {
        if (sub.status !== 'live') return false;
        if (sub.endsAt > now) return false;
        if (
          sub.bidderUuid !== expected.bidderUuid ||
          sub.bids !== expected.bids
        )
          return false;
        sub.status = 'closed';
        sub.settledTxId = tx;
        sub.updatedAt = NOW;
        return true;
      },
    ),
    upsertParcela: jest.fn(async (d: { status: string }) => {
      parcela.status = d.status;
    }),
    insertHistorial: jest.fn(async (d: Omit<Hist, 'id' | 'changedAt'>) => {
      history.push({ ...d, id: history.length + 1, changedAt: NOW });
      return history.length;
    }),
    latestHistorial: jest.fn(async () => history[history.length - 1] ?? null),
    historialByReasonPrefix: jest.fn(async (_r: string, prefix: string) =>
      history.filter((h) => h.reason?.startsWith(prefix)),
    ),
  };
  const treasury = {
    credit: jest.fn(
      async (
        _u: string,
        amount: number,
        _t: unknown,
        _r: string,
        key?: string,
      ) => {
        if (key && charges.has(key)) return charges.get(key)!;
        if (money < amount) throw new BadRequestException('refused');
        money -= amount;
        const id = ++ledgerId;
        if (key) charges.set(key, id);
        return id;
      },
    ),
    debit: jest.fn(
      async (
        _u: string,
        amount: number,
        _t: unknown,
        _r: string,
        key?: string,
      ) => {
        if (key && charges.has(key)) return charges.get(key)!;
        money += amount;
        const id = ++ledgerId;
        if (key) charges.set(key, id);
        return id;
      },
    ),
  };
  const notices = { notify: jest.fn(async () => undefined) };
  const audit = { log: jest.fn(async () => undefined) };
  const service = new SubastaSettlementService(
    repo as any,
    treasury as any,
    notices as any,
    audit as any,
  );
  return {
    sub,
    history,
    parcela,
    repo,
    treasury,
    notices,
    audit,
    service,
    money: () => money,
  };
}

const SYSTEM = { actor: SETTLE_SYSTEM_ACTOR, early: false };
const done = (o: any) => {
  expect(o.kind).toBe('done');
  return o.result;
};

describe('SubastaSettlementService', () => {
  it('charges the leader, closes, registers the sale and tells the winner', async () => {
    const w = world();
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r).toMatchObject({
      status: 'closed',
      winnerUuid: LEADER,
      amount: 21000,
      transfer: true,
      alreadySettled: false,
    });
    expect(w.money()).toBe(29000);
    expect(w.treasury.credit).toHaveBeenCalledWith(
      LEADER,
      21000,
      expect.anything(),
      expect.any(String),
      'auction:8:4',
    );
    expect(w.history).toHaveLength(1);
    expect(w.history[0].reason).toBe('Subasta S-0008 · 21.000 ₽');
    expect(w.history[0].newOwnerUuid).toBe(LEADER);
    expect(w.parcela.status).toBe('ocupada');
    expect(w.notices.notify).toHaveBeenCalledWith(LEADER, expect.anything());
    expect(w.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: 'system' }),
    );
  });

  it('a replay charges once and returns the stored result', async () => {
    const w = world();
    await w.service.settle(8, SYSTEM, NOW);
    const again = done(await w.service.settle(8, SYSTEM, NOW));
    expect(again).toMatchObject({
      status: 'closed',
      winnerUuid: LEADER,
      amount: 21000,
      transfer: true,
      alreadySettled: true,
    });
    expect(w.money()).toBe(29000);
    expect(w.treasury.credit).toHaveBeenCalledTimes(1);
    expect(w.history).toHaveLength(1);
    expect(w.notices.notify).toHaveBeenCalledTimes(1);
  });

  it('transfer is false once a later history row exists (a reconcile never undoes it)', async () => {
    const w = world();
    await w.service.settle(8, SYSTEM, NOW);
    w.history.push({
      id: 99,
      regionId: w.sub.regionId,
      newOwnerUuid: SOMEONE,
      reason: 'Reasignada por el Gobierno',
      changedAt: NOW,
    });
    const again = done(await w.service.settle(8, SYSTEM, NOW));
    expect(again.transfer).toBe(false);
    expect(again.winnerUuid).toBe(LEADER);
    expect(w.history).toHaveLength(2);
  });

  it('finishes a sale that crashed after the close, once, and only if nothing touched the plot', async () => {
    const w = world();
    // closed and charged, but the history row was never written
    w.sub.status = 'closed';
    w.sub.settledTxId = 101;
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r.transfer).toBe(true);
    expect(w.history).toHaveLength(1);
    expect(w.parcela.status).toBe('ocupada');
    expect(w.treasury.credit).not.toHaveBeenCalled();
  });

  it('no bids: closes empty, plot vacante, nobody charged or notified', async () => {
    const w = world({ bidderUuid: null, bids: 0, currentBid: 1000 });
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r).toMatchObject({
      status: 'closed',
      winnerUuid: null,
      amount: 0,
      transfer: false,
    });
    expect(w.treasury.credit).not.toHaveBeenCalled();
    expect(w.parcela.status).toBe('vacante');
    expect(w.history).toHaveLength(0);
    expect(w.notices.notify).not.toHaveBeenCalled();
  });

  it('a leader who cannot pay: closed unsold, plot vacante, leader notified, no money moved', async () => {
    const w = world({}, 500);
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r).toMatchObject({
      status: 'closed',
      winnerUuid: null,
      amount: 0,
      transfer: false,
    });
    expect(w.sub.status).toBe('closed');
    expect(w.sub.settledTxId).toBeNull();
    expect(w.money()).toBe(500);
    expect(w.parcela.status).toBe('vacante');
    expect(w.history).toHaveLength(0);
    expect(w.notices.notify).toHaveBeenCalledWith(
      LEADER,
      expect.objectContaining({ title: 'No se te ha adjudicado la subasta' }),
    );
  });

  it('an auction that is not due is refused for the server and stays live', async () => {
    const w = world({ endsAt: FUTURE });
    const o = await w.service.settle(8, SYSTEM, NOW);
    expect(o).toEqual({ kind: 'not_due', endsAt: FUTURE });
    expect(w.sub.status).toBe('live');
    expect(w.treasury.credit).not.toHaveBeenCalled();
  });

  it('an early close by an officer fences bidding first and then settles a future auction', async () => {
    const w = world({ endsAt: FUTURE });
    const r = done(
      await w.service.settle(8, { actor: OFFICER, early: true }, NOW),
    );
    expect(r.transfer).toBe(true);
    expect(w.repo.fenceSubasta).toHaveBeenCalledTimes(1);
    const fence = w.repo.fenceSubasta.mock.invocationCallOrder[0];
    expect(fence).toBeLessThan(w.treasury.credit.mock.invocationCallOrder[0]);
    expect(w.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: OFFICER }),
    );
  });

  it('two concurrent settles charge once', async () => {
    const w = world();
    const [a, b] = await Promise.all([
      w.service.settle(8, SYSTEM, NOW),
      w.service.settle(8, SYSTEM, NOW),
    ]);
    const results = [done(a), done(b)];
    expect(w.money()).toBe(29000);
    expect(new Set(w.treasury.credit.mock.calls.map((c) => c[4]))).toEqual(
      new Set(['auction:8:4']),
    );
    expect(results.filter((r) => !r.alreadySettled)).toHaveLength(1);
    expect(w.history).toHaveLength(1);
    expect(w.notices.notify).toHaveBeenCalledTimes(1);
  });

  it('refunds when the auction was cancelled between the charge and the close', async () => {
    const w = world();
    w.treasury.credit.mockImplementationOnce(async () => {
      w.sub.status = 'cancelled';
      return 101;
    });
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r).toMatchObject({ status: 'cancelled', transfer: false });
    expect(w.treasury.debit).toHaveBeenCalledWith(
      LEADER,
      21000,
      expect.anything(),
      expect.any(String),
      'auction-refund:8:4',
    );
    expect(w.history).toHaveLength(0);
  });

  it('a new leader after an extension is charged separately and the first charge is refunded, leaving the auction live', async () => {
    const w = world();
    // between the charge of LEADER and the close: extended, and SOMEONE bids
    w.treasury.credit.mockImplementationOnce(async () => {
      w.sub.bidderUuid = SOMEONE;
      w.sub.bids = 5;
      w.sub.currentBid = 21200;
      w.sub.endsAt = FUTURE;
      return 101;
    });
    const first = await w.service.settle(8, SYSTEM, NOW);
    expect(first).toEqual({ kind: 'not_due', endsAt: FUTURE });
    expect(w.sub.status).toBe('live');
    expect(w.treasury.debit).toHaveBeenCalledTimes(1);
    expect(w.treasury.debit).toHaveBeenCalledWith(
      LEADER,
      21000,
      expect.anything(),
      expect.any(String),
      'auction-refund:8:4',
    );
    expect(w.history).toHaveLength(0);

    // it ends later: SOMEONE is charged under its own key, and is the recorded winner
    w.sub.endsAt = PAST;
    const second = done(await w.service.settle(8, SYSTEM, NOW));
    expect(second).toMatchObject({
      winnerUuid: SOMEONE,
      amount: 21200,
      transfer: true,
    });
    expect(w.treasury.credit).toHaveBeenLastCalledWith(
      SOMEONE,
      21200,
      expect.anything(),
      expect.any(String),
      'auction:8:5',
    );
    expect(w.history[0].newOwnerUuid).toBe(SOMEONE);
  });

  it('two losing runs (cancelled / outbid) replay one refund with the same reason and do not throw', async () => {
    const w = world();
    const reasons = new Map<string, string>();
    const refunds = new Set<string>();
    w.treasury.debit.mockImplementation(
      async (
        _u: string,
        _a: number,
        _t: unknown,
        reason: string,
        key?: string,
      ) => {
        if (key && reasons.has(key) && reasons.get(key) !== reason) {
          throw new Error('BANK_IDEMPOTENCY_CONFLICT');
        }
        if (key) reasons.set(key, reason);
        if (key && !refunds.has(key)) refunds.add(key);
        return 200;
      },
    );
    let calls = 0;
    w.treasury.credit.mockImplementation(async () => {
      calls += 1;
      if (calls === 1) {
        w.sub.status = 'cancelled';
      } else {
        w.sub.status = 'live';
        w.sub.bidderUuid = SOMEONE;
        w.sub.bids = 5;
        w.sub.endsAt = FUTURE;
      }
      return 101;
    });
    const out = await Promise.all([
      w.service.settle(8, SYSTEM, NOW),
      w.service.settle(8, SYSTEM, NOW),
    ]);
    expect(out).toHaveLength(2);
    expect(refunds.size).toBe(1);
    expect(new Set(w.treasury.debit.mock.calls.map((c) => c[3])).size).toBe(1);
  });

  it('an extension with no new bid between the read and the close keeps the auction live and refunds once', async () => {
    const w = world();
    w.treasury.credit.mockImplementationOnce(async () => {
      w.sub.endsAt = FUTURE; // extended, same leader, same bids
      return 101;
    });
    const r = await w.service.settle(8, SYSTEM, NOW);
    expect(r).toEqual({ kind: 'not_due', endsAt: FUTURE });
    expect(w.sub.status).toBe('live');
    expect(w.treasury.debit).toHaveBeenCalledTimes(1);
    expect(w.treasury.debit).toHaveBeenCalledWith(
      LEADER,
      21000,
      expect.anything(),
      'Devolución subasta S-0008',
      'auction-refund:8:4',
    );
    expect(w.history).toHaveLength(0);
  });

  it('a close lost to a close that stored another transaction refunds', async () => {
    const w = world();
    w.treasury.credit.mockImplementationOnce(async () => {
      w.sub.status = 'closed';
      w.sub.settledTxId = 999;
      return 101;
    });
    done(await w.service.settle(8, SYSTEM, NOW));
    expect(w.treasury.debit).toHaveBeenCalledTimes(1);
  });

  it('a crash after the charge is healed by the next settle: one charge, the sale closes', async () => {
    const w = world();
    w.repo.closeSubastaIfLive.mockRejectedValueOnce(new Error('process died'));
    await expect(w.service.settle(8, SYSTEM, NOW)).rejects.toThrow('died');
    expect(w.money()).toBe(29000);
    expect(w.sub.status).toBe('live');
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r).toMatchObject({ winnerUuid: LEADER, transfer: true });
    expect(w.money()).toBe(29000);
    expect(w.treasury.debit).not.toHaveBeenCalled();
  });

  it('a close lost to a same-state close by another run does not refund', async () => {
    const w = world();
    w.treasury.credit.mockImplementationOnce(async () => {
      w.sub.status = 'closed';
      w.sub.settledTxId = 101;
      return 101;
    });
    const r = done(await w.service.settle(8, SYSTEM, NOW));
    expect(r.status).toBe('closed');
    expect(w.treasury.debit).not.toHaveBeenCalled();
  });

  it('an infrastructure error is not a verdict on the leader: it rethrows and the auction stays live', async () => {
    const w = world();
    w.treasury.credit.mockRejectedValueOnce(new Error('database down'));
    await expect(w.service.settle(8, SYSTEM, NOW)).rejects.toThrow(
      'database down',
    );
    expect(w.sub.status).toBe('live');
  });

  it('reports a missing auction', async () => {
    const w = world();
    expect(await w.service.settle(999, SYSTEM, NOW)).toEqual({
      kind: 'missing',
    });
  });
});

describe('UrbanismoService.closeSubasta — officer path', () => {
  function build(ping: jest.Mock) {
    const repo = {
      findSubasta: jest.fn().mockResolvedValue({
        id: 8,
        code: 'SUB-ABC',
        status: 'live',
        bidderUuid: LEADER,
        currentBid: 21000,
        bids: 1,
      }),
    };
    const settlement = { settle: jest.fn() };
    const facade = { ping, setPlotOwner: jest.fn() };
    const service = new UrbanismoService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      facade as any,
      { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
      { log: jest.fn() } as any,
      {} as any,
      settlement as any,
      { notify: jest.fn() } as any,
    );
    return { service, settlement, facade };
  }

  it('a game server that does not answer is 503 and the auction is never settled', async () => {
    const { service, settlement, facade } = build(
      jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    );
    const err = await service.closeSubasta(8, OFFICER).catch((e) => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect(settlement.settle).not.toHaveBeenCalled();
    expect(facade.setPlotOwner).not.toHaveBeenCalled();
  });

  it('settles after a ping and sets the owner in game with the stored amount', async () => {
    const { service, settlement, facade } = build(
      jest.fn().mockResolvedValue(undefined),
    );
    settlement.settle.mockResolvedValue({
      kind: 'done',
      result: {
        status: 'closed',
        winnerUuid: LEADER,
        regionId: 'pueblo__parcela_3',
        amount: 21000,
        transfer: true,
        alreadySettled: false,
      },
    });
    jest
      .spyOn(service as any, 'getSubasta')
      .mockResolvedValue({ id: 8 } as any);
    await service.closeSubasta(8, OFFICER);
    expect(settlement.settle).toHaveBeenCalledWith(8, {
      actor: OFFICER,
      early: true,
    });
    expect(facade.setPlotOwner).toHaveBeenCalledWith(
      'pueblo__parcela_3',
      LEADER,
      'auction',
      21000,
    );
  });

  it('a failed owner call does not undo the sale', async () => {
    const { service, settlement, facade } = build(
      jest.fn().mockResolvedValue(undefined),
    );
    settlement.settle.mockResolvedValue({
      kind: 'done',
      result: {
        status: 'closed',
        winnerUuid: LEADER,
        regionId: 'r',
        amount: 5,
        transfer: true,
        alreadySettled: false,
      },
    });
    facade.setPlotOwner.mockRejectedValue(new Error('503'));
    jest
      .spyOn(service as any, 'getSubasta')
      .mockResolvedValue({ id: 8 } as any);
    await expect(service.closeSubasta(8, OFFICER)).resolves.toMatchObject({
      handover: 'pending',
    });
  });

  it('reports the hand-over as done when the game took the owner', async () => {
    const { service, settlement } = build(
      jest.fn().mockResolvedValue(undefined),
    );
    settlement.settle.mockResolvedValue({
      kind: 'done',
      result: {
        status: 'closed',
        winnerUuid: LEADER,
        regionId: 'r',
        amount: 5,
        transfer: true,
        alreadySettled: false,
      },
    });
    jest
      .spyOn(service as any, 'getSubasta')
      .mockResolvedValue({ id: 8 } as any);
    await expect(service.closeSubasta(8, OFFICER)).resolves.toMatchObject({
      handover: 'done',
    });
  });

  it('a close that lost to a new bid is a 400 and nothing is handed over', async () => {
    const { service, settlement, facade } = build(
      jest.fn().mockResolvedValue(undefined),
    );
    settlement.settle.mockResolvedValue({
      kind: 'not_due',
      endsAt: new Date(),
    });
    const err = await service.closeSubasta(8, OFFICER).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(facade.setPlotOwner).not.toHaveBeenCalled();
  });
});

describe('UrbanismoService.settleSubasta — who may call it', () => {
  function build() {
    const settlement = { settle: jest.fn() };
    const service = new UrbanismoService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      settlement as any,
      { notify: jest.fn() } as any,
    );
    return { service, settlement };
  }
  const result = {
    status: 'closed',
    winnerUuid: LEADER,
    regionId: 'r',
    amount: 5,
    transfer: true,
    alreadySettled: false,
  };

  it('the server settles as system and a not-due auction is a 400', async () => {
    const { service, settlement } = build();
    settlement.settle.mockResolvedValueOnce({ kind: 'done', result });
    await service.settleSubasta(8, { serverAuthed: true });
    expect(settlement.settle).toHaveBeenCalledWith(8, {
      actor: SETTLE_SYSTEM_ACTOR,
      early: false,
    });
    settlement.settle.mockResolvedValueOnce({
      kind: 'not_due',
      endsAt: FUTURE,
    });
    await expect(
      service.settleSubasta(8, { serverAuthed: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('a citizen is refused and nothing is settled', async () => {
    const { service, settlement } = build();
    await expect(
      service.settleSubasta(8, {
        serverAuthed: false,
        mcUuid: SOMEONE,
        roles: [],
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(settlement.settle).not.toHaveBeenCalled();
  });
});

describe('UrbanismoService.cancel — only before the end time', () => {
  function build(cancelled: boolean, live: boolean) {
    const repo = {
      findSubasta: jest.fn().mockResolvedValue({
        id: 8,
        code: 'SUB-ABC',
        status: 'live',
        regionId: 'r',
        town: 't',
        number: 1,
        bidderUuid: LEADER,
      }),
      cancelSubastaIfLive: jest.fn().mockResolvedValue(cancelled),
      upsertParcela: jest.fn(),
    };
    repo.findSubasta
      .mockResolvedValueOnce({ id: 8, code: 'SUB-ABC', status: 'live' })
      .mockResolvedValue({
        id: 8,
        code: 'SUB-ABC',
        status: live ? 'live' : 'cancelled',
      });
    const treasury = { credit: jest.fn(), debit: jest.fn() };
    const service = new UrbanismoService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      {} as any,
      { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
      { log: jest.fn() } as any,
      treasury as any,
      {} as any,
      { notify: jest.fn() } as any,
    );
    jest
      .spyOn(service as any, 'getSubasta')
      .mockResolvedValue({ id: 8 } as any);
    return { service, repo, treasury };
  }

  it('cancels before the end and passes the clock to the conditional UPDATE', async () => {
    const { service, repo } = build(true, false);
    await service.updateSubasta(
      8,
      { status: 'cancelled', cancelReason: 'error de alta' } as any,
      OFFICER,
    );
    expect(repo.cancelSubastaIfLive).toHaveBeenCalledWith(8, expect.any(Date));
    expect(repo.upsertParcela).toHaveBeenCalled();
  });

  it('at or after the end it is refused with the settle message and moves no money', async () => {
    const { service, repo, treasury } = build(false, true);
    const err = await service
      .updateSubasta(
        8,
        { status: 'cancelled', cancelReason: 'error de alta' } as any,
        OFFICER,
      )
      .catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse().userMessage).toBe(
      'La subasta ya ha terminado: ciérrala para liquidarla.',
    );
    expect(repo.upsertParcela).not.toHaveBeenCalled();
    expect(treasury.credit).not.toHaveBeenCalled();
    expect(treasury.debit).not.toHaveBeenCalled();
  });
});

describe('UrbanismoService.extend — only while the auction has not ended', () => {
  function build(extended: boolean, live: boolean) {
    const repo = {
      findSubasta: jest.fn().mockResolvedValue({
        id: 8,
        code: 'SUB-ABC',
        status: live ? 'live' : 'closed',
      }),
      extendSubasta: jest.fn().mockResolvedValue(extended),
    };
    const service = new UrbanismoService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      {} as any,
      { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
      { log: jest.fn() } as any,
      {} as any,
      {} as any,
      { notify: jest.fn() } as any,
    );
    jest
      .spyOn(service as any, 'getSubasta')
      .mockResolvedValue({ id: 8 } as any);
    return { service, repo };
  }
  const existing = {
    id: 8,
    code: 'SUB-ABC',
    bidderUuid: LEADER,
    town: 't',
    number: 1,
    endsAt: FUTURE,
  };

  it('before the end it extends from the old end and passes the clock to the UPDATE', async () => {
    const { service, repo } = build(true, true);
    await (service as any).extendSubasta(existing, 1, OFFICER);
    expect(repo.extendSubasta).toHaveBeenCalledWith(
      8,
      new Date(FUTURE.getTime() + 86400000),
      expect.any(Date),
    );
  });

  it('after the end it is refused with the settle message and nothing changes', async () => {
    const { service, repo } = build(false, true);
    const err = await (service as any)
      .extendSubasta(existing, 1, OFFICER)
      .catch((e: any) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse().userMessage).toBe(
      'La subasta ya ha terminado: ciérrala para liquidarla.',
    );
    expect(repo.extendSubasta).toHaveBeenCalledTimes(1);
  });
});
