import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { TournamentsRepository } from '../repositories/tournaments.repository';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ReadBatch, WorkSlots } from '@api/_utils/read-batch';
import { MatchReportService } from './match-report.service';
import { MatchesService } from './matches.service';

describe('concurrent reads', () => {
  it('preserves order and duplicates, caps batches and never caches session versions', async () => {
    let sv = 1;
    const query = jest.fn(async (ids: number[]) => ids.map((id) => [id, sv]));
    const reads = new ReadBatch(query);
    const ids = Array.from({ length: 512 }, (_, i) => i % 37);
    const pending = ids.map((id) => reads.get(id));
    sv++;
    expect(await Promise.all(pending)).toEqual(ids.map((id) => [id, 1]));
    expect(query).toHaveBeenCalledTimes(8);
    expect(await reads.get(5)).toEqual([5, 2]);
  });
  it('rejects all readers on failure and isolates the next query', async () => {
    const reads = new ReadBatch<number, number>(async (ids) => {
      if (ids.includes(1)) throw new Error('offline');
      return ids;
    });
    const result = await Promise.allSettled([reads.get(1), reads.get(2)]);
    expect(result.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(await reads.get(3)).toBe(3);
  });
});
it('uses the final override from the snapshot and waits for both proposal side effects', async () => {
  let release!: () => void;
  const chat = new Promise<void>((done) => {
    release = done;
  });
  let notified!: () => void;
  const started = new Promise<void>((done) => {
    notified = done;
  });
  const match = {
    id: 1,
    tournamentId: 2,
    bracket: 'winners',
    roundNumber: 3,
    status: 'ready',
    topParticipantId: 3,
    botParticipantId: 4,
  };
  const t = { id: 2, bestOf: 3 };
  const repo = {
    reportContext: jest.fn().mockResolvedValue({
      match,
      t,
      maxWinnersRound: 3,
      phase: { format: 'single', status: 'live', bestOf: 3, finalsBestOf: 5 },
      top: { id: 3, userId: 30, name: 'A' },
      bot: { id: 4, userId: 40, name: 'B' },
    }),
    claimProposal: jest.fn().mockResolvedValue(true),
    addSystemMessage: jest.fn(() => chat),
  };
  const notify = { notifyProposal: jest.fn(async () => notified()) };
  const service = new MatchReportService(
    repo as never,
    {} as never,
    notify as never,
  );
  await expect(service.propose(2, 1, 40, { games: 'WW' })).rejects.toThrow(
    BadRequestException,
  );
  expect(repo.claimProposal).not.toHaveBeenCalled();
  let finished = false;
  const result = service.propose(2, 1, 40, { games: 'WWW' }).then(() => {
    finished = true;
  });
  await started;
  await new Promise<void>((done) => setImmediate(done));
  expect(finished).toBe(false);
  expect(repo.claimProposal).toHaveBeenCalledWith(
    match,
    expect.objectContaining({
      proposedGames: 'LLL',
      proposedByParticipantId: 4,
    }),
  );
  expect(notify.notifyProposal).toHaveBeenCalledWith(t, match, 30);
  release();
  await result;
  expect(finished).toBe(true);
});

describe('Swiss rival confirmation', () => {
  function setup() {
    const match = {
      id: 1,
      tournamentId: 2,
      bracket: 'swiss',
      status: 'ready',
      proposalState: 'pending',
      topParticipantId: 3,
      botParticipantId: 4,
      proposedByParticipantId: 3,
      proposedTopScore: 1,
      proposedBotScore: 2,
      version: 5,
    };
    const repo = {
      reportContext: jest.fn().mockResolvedValue({
        match,
        t: { id: 2, bestOf: 3 },
        top: { id: 3, userId: 30 },
        bot: { id: 4, userId: 40 },
      }),
      claimSwissConfirmation: jest.fn().mockResolvedValue(true),
      addSystemMessage: jest.fn(),
    };
    const matches = new MatchesService(repo as never, {} as never, {} as never);
    const service = new MatchReportService(repo as never, matches, {} as never);
    return { repo, match, service };
  }
  it('checks both seats and the proposal snapshot in one settlement', async () => {
    const { repo, match, service } = setup();
    await service.confirm(2, 1, 40, { accept: true });
    expect(repo.claimSwissConfirmation).toHaveBeenCalledWith(match);
    expect(repo.addSystemMessage).toHaveBeenCalledTimes(1);
  });
  it('acknowledges committed results while draining slow chat on shutdown', async () => {
    const { repo, service } = setup();
    let finish!: () => void;
    repo.addSystemMessage.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    await expect(service.confirm(2, 1, 40, { accept: true })).resolves.toEqual({
      success: true,
    });
    const drained = jest.fn();
    const shutdown = service.onModuleDestroy().then(drained);
    await Promise.resolve();
    await Promise.resolve();
    expect(drained).not.toHaveBeenCalled();
    finish();
    await shutdown;
    expect(drained).toHaveBeenCalledTimes(1);
  });
  it('does not announce a result when a dispute or concurrent settlement wins', async () => {
    const { repo, service } = setup();
    repo.claimSwissConfirmation.mockResolvedValue(false);
    await expect(service.confirm(2, 1, 40, { accept: true })).rejects.toThrow(
      BadRequestException,
    );
    expect(repo.addSystemMessage).not.toHaveBeenCalled();
  });
  it('rejects other tournaments, spectators and the proposer before writing', async () => {
    const { repo, service } = setup();
    await expect(service.confirm(9, 1, 40, { accept: true })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.confirm(2, 1, 99, { accept: true })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.confirm(2, 1, 30, { accept: true })).rejects.toThrow(
      BadRequestException,
    );
    expect(repo.claimSwissConfirmation).not.toHaveBeenCalled();
  });
});

describe('Swiss batch transaction', () => {
  const seat = {
    id: 1,
    version: 4,
    topParticipantId: 30,
    botParticipantId: 31,
    proposedByParticipantId: 30,
    proposedTopScore: 1,
    proposedBotScore: 2,
  };
  function setup(affectedRows: number) {
    const update = {
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockResolvedValue([{ affectedRows }]),
    };
    const tx = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      for: jest.fn().mockResolvedValue([seat, { ...seat, id: 2 }]),
      update: jest.fn(() => update),
    };
    const db = {
      update: jest.fn(() => update),
      transaction: jest.fn((fn) => fn(tx)),
    };
    const repo = new TournamentsRepository(db as never);
    return {
      update,
      tx,
      db,
      repo,
      submit: (changes: Partial<typeof seat> = {}) =>
        repo.claimSwissConfirmation({ ...seat, ...changes } as never),
    };
  }
  function proposals(repo: TournamentsRepository) {
    return [1, 2].map((id) =>
      repo.claimProposal({ ...seat, id } as never, {
        proposedByParticipantId: 30,
        proposedTopScore: 1,
        proposedBotScore: 2,
        proposedGames: 'LWL',
        proposedAt: new Date(),
        proposalExpiresAt: new Date(),
      }),
    );
  }
  it('claims distinct open matches in one guarded statement', async () => {
    const { repo, db, update } = setup(2);
    expect(await Promise.all(proposals(repo))).toEqual([true, true]);
    expect(db.transaction).not.toHaveBeenCalled();
    const sql = new MySqlDialect().sqlToQuery(
      update.where.mock.calls[0][0],
    ).sql;
    expect(sql).toContain('for update');
    for (const field of [
      'version',
      'top_participant_id',
      'bot_participant_id',
      'proposed_by_participant_id',
      'status',
    ]) {
      expect(sql.split(field)).toHaveLength(3);
    }
  });
  it('rechecks a stale proposal group and accepts only the remaining match', async () => {
    const { repo, tx, update } = setup(1);
    update.where.mockResolvedValueOnce([{ affectedRows: 0 }]);
    tx.for.mockResolvedValue([{ id: 2, version: 4, top: 30, bot: 31 }]);
    expect(await Promise.all(proposals(repo))).toEqual([false, true]);
  });
  it('does not replay a proposal after an uncertain write', async () => {
    const { repo, db, update } = setup(2);
    update.where.mockRejectedValueOnce(new Error('offline'));
    await expect(Promise.all(proposals(repo))).rejects.toThrow('offline');
    expect(db.transaction).not.toHaveBeenCalled();
  });
  it('only accepts the first matching seat snapshot for each proposal', async () => {
    const { tx, repo } = setup(1);
    tx.for.mockResolvedValue([{ id: 1, version: 4, top: 30, bot: 31 }]);
    const submit = (version: number) =>
      repo.claimProposal({ ...seat, version } as never, {
        proposedByParticipantId: 30,
        proposedTopScore: 1,
        proposedBotScore: 2,
        proposedGames: 'LWL',
        proposedAt: new Date(),
        proposalExpiresAt: new Date(),
      });
    expect(await Promise.all([submit(3), submit(4), submit(4)])).toEqual([
      false,
      true,
      false,
    ]);
    expect(tx.update).toHaveBeenCalledTimes(1);
  });

  it('settles each current proposal once even when stale requests arrive first', async () => {
    const { submit, db, tx } = setup(2);
    expect(
      await Promise.all([
        submit({ version: 3 }),
        submit({ topParticipantId: 42 }),
        submit({ proposedBotScore: 0 }),
        submit({ proposedByParticipantId: 31 }),
        submit(),
        submit(),
        submit({ id: 2 }),
        submit({ id: 3 }),
      ]),
    ).toEqual([false, false, false, false, true, false, true, false]);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(tx.for).toHaveBeenCalledWith('update');
    expect(tx.update).toHaveBeenCalledTimes(1);
  });
  it('uses a single conditional update for independent Swiss tables', async () => {
    const { submit, db, tx, update } = setup(2);
    expect(await Promise.all([submit(), submit({ id: 2 })])).toEqual([
      true,
      true,
    ]);
    expect(db.transaction).not.toHaveBeenCalled();
    expect(db.update).toHaveBeenCalledTimes(1);
    expect(tx.for).not.toHaveBeenCalled();
    const { sql, params } = new MySqlDialect().sqlToQuery(
      update.where.mock.calls[0][0],
    );
    expect(sql).toMatch(/select count\(\*\) as n[\s\S]+for update/i);
    const [outer, locked] = sql.split('select count(*) as n');
    for (const column of [
      'version',
      'proposed_by_participant_id',
      'proposed_top_score',
      'proposed_bot_score',
      'top_participant_id',
      'bot_participant_id',
    ]) {
      expect(outer).toContain(column);
      expect(locked).toContain(column);
    }
    expect(params[params.length - 1]).toBe(2);
    const middle = (params.length - 1) / 2;
    expect(params.slice(0, middle)).toEqual(params.slice(middle, -1));
  });
  it('rechecks skipped batches under lock and only credits remaining proposals', async () => {
    const { submit, db, tx, update } = setup(1);
    update.where.mockResolvedValueOnce([{ affectedRows: 0 }]);
    tx.for.mockResolvedValue([seat]);
    expect(await Promise.all([submit(), submit({ id: 2 })])).toEqual([
      true,
      false,
    ]);
    expect(db.transaction).toHaveBeenCalledTimes(1);
  });
  it('never retries an uncertain database error', async () => {
    const { submit, db, update } = setup(1);
    update.where.mockRejectedValueOnce(new Error('connection lost'));
    await expect(Promise.all([submit(), submit({ id: 2 })])).rejects.toThrow(
      'connection lost',
    );
    expect(db.transaction).not.toHaveBeenCalled();
  });
  it('fails closed on an unexpected partial write', async () => {
    const { submit } = setup(1);
    const results = await Promise.allSettled([submit(), submit({ id: 2 })]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  });
});

it('bounds concurrent work and hands off a failed slot in order', async () => {
  const slots = new WorkSlots(2);
  let active = 0,
    peak = 0;
  const order: number[] = [];
  const results = await Promise.allSettled(
    Array.from({ length: 32 }, (_, i) =>
      slots.run(async () => {
        order.push(i);
        active++;
        peak = Math.max(active, peak);
        await Promise.resolve();
        active--;
        if (i % 5 === 0) throw new Error('test');
        return i;
      }),
    ),
  );
  expect(peak).toBe(2);
  expect(order).toEqual(Array.from({ length: 32 }, (_, i) => i));
  expect(results.filter((x) => x.status === 'rejected')).toHaveLength(7);
});
