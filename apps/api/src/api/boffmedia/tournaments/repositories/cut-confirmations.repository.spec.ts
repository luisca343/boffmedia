import type { TournamentMatch as Match } from '@/_db/schema/BoffMediaTournaments';
import { CutConfirmations, resolveCut } from './cut-confirmations.repository';

const pending = (id: number, bracket: Match['bracket'] = 'winners') =>
  ({
    id,
    bracket,
    phaseId: 3,
    tournamentId: 1,
    status: 'pending',
    topParticipantId: null,
    botParticipantId: null,
    version: 0,
    proposalState: null,
    proposedByParticipantId: null,
    proposedTopScore: null,
    proposedBotScore: null,
    proposedGames: null,
    proposedAt: null,
    winnerParticipantId: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
  }) as Match;
function semifinal(id: number, slot: Match['nextMatchSlot']): Match {
  return {
    ...pending(id),
    status: 'ready',
    topParticipantId: 10 * id,
    botParticipantId: 10 * id + 1,
    proposedByParticipantId: 10 * id,
    proposedTopScore: slot === 'top' ? 2 : 1,
    proposedBotScore: slot === 'top' ? 1 : 2,
    proposalState: 'pending',
    proposedAt: new Date(1000),
    nextMatchId: 3,
    nextMatchSlot: slot,
    loserNextMatchId: 4,
    loserNextMatchSlot: slot,
  };
}
function bracket() {
  return [
    semifinal(1, 'top'),
    semifinal(2, 'bot'),
    pending(3),
    pending(4, 'third'),
  ];
}
function podium() {
  const rows = bracket();
  resolveCut(
    rows,
    rows.slice(0, 2).map((row) => ({ ...row })),
    3,
    null,
  );
  for (const row of rows.slice(2)) {
    row.proposalState = 'pending';
    row.proposedByParticipantId = row.botParticipantId;
    row.proposedTopScore = 1;
    row.proposedBotScore = row.id === 3 ? 3 : 2;
  }
  return rows;
}
describe('single elimination rival confirmations', () => {
  it('fills both sides of each match exactly once and rejects duplicates and stale snapshots', () => {
    const rows = bracket();
    const [a, b] = rows.map((r) => ({ ...r }));
    const result = resolveCut(
      rows,
      [
        { ...a, version: 1 },
        { ...a, botParticipantId: 13 },
        { ...a, proposedBotScore: 0 },
        { ...a, proposedAt: new Date(2000) },
        b,
        a,
        a,
        b,
      ],
      3,
      null,
    );
    expect(result.outcomes).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
    expect(result.changed).toHaveLength(4);
    expect(
      result.ready.map((r) => [r.id, r.topParticipantId, r.botParticipantId]),
    ).toEqual([
      [3, 10, 21],
      [4, 11, 20],
    ]);
    expect(result.complete).toBe(false);
  });
  it('does not open a successor until both seats are present', () => {
    const rows = bracket();
    const first = resolveCut(rows, [{ ...rows[0] }], 3, null);
    expect(first.ready).toEqual([]);
    expect(rows[2].status).toBe('pending');
    expect(rows[3].status).toBe('pending');
    expect(resolveCut(rows, [{ ...rows[1] }], 3, null).ready).toHaveLength(2);
  });
  it.each([
    [2, 3],
    [3, 2],
  ])('closes only after both podium results in order %i, %i', (i, j) => {
    const rows = podium();
    const first = resolveCut(rows, [{ ...rows[i] }], 3, 5);
    expect(first.complete).toBe(false);
    expect(first.final?.winnerParticipantId).toBe(i === 2 ? 21 : undefined);
    const second = resolveCut(rows, [{ ...rows[j] }], 3, 5);
    expect(second.complete).toBe(true);
    expect(second.final?.winnerParticipantId).toBe(j === 2 ? 21 : undefined);
  });
  it('applies BO5 only to the final when both podium matches arrive together', () => {
    const rows = podium();
    const result = resolveCut(
      rows,
      rows.slice(2).map((row) => ({ ...row })),
      3,
      5,
    );
    expect(result.outcomes).toEqual([true, true]);
    expect(result.final?.id).toBe(3);
    expect(result.complete).toBe(true);
  });
  it('does not award an invalid or disputed result', () => {
    const rows = bracket();
    const requests = rows.slice(0, 2).map((row) => ({ ...row }));
    rows[0].proposalState = 'disputed';
    rows[1].proposedTopScore = requests[1].proposedTopScore = 2;
    expect(resolveCut(rows, requests, 3, null).changed).toEqual([]);
  });
  it('aborts instead of replacing an occupied destination', () => {
    const rows = bracket();
    rows[2].topParticipantId = 99;
    expect(() => resolveCut(rows, [{ ...rows[0] }], 3, null)).toThrow(
      'Invalid cut destination',
    );
  });
});

describe('cut transaction boundaries', () => {
  it('joins during BEGIN, freezes before the read and waits for commit', async () => {
    let begin!: () => void, commit!: () => void;
    const opening = new Promise<void>((r) => {
      begin = r;
    });
    const committing = new Promise<void>((r) => {
      commit = r;
    });
    const query = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      for: jest.fn().mockResolvedValue([]),
    };
    const transaction = jest.fn(async (run) => {
      await opening;
      const results = await run(query);
      await committing;
      return results;
    });
    const queue = new CutConfirmations({ transaction } as never);
    const [first, second] = bracket();
    const received = jest.fn();
    const a = queue.confirm(first).then(received);
    await Promise.resolve();
    expect(transaction).toHaveBeenCalledTimes(1);
    const b = queue.confirm(second);
    begin();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(query.for).toHaveBeenCalledTimes(1);
    expect(received).not.toHaveBeenCalled();
    const c = queue.confirm(first);
    commit();
    await a;
    expect(received).toHaveBeenCalledWith(false);
    expect(await b).toBe(false);
    expect(await c).toBe(false);
    expect(transaction).toHaveBeenCalledTimes(2);
  });
  it.each([false, true])(
    'accepts siblings during a full-phase read but not commit (small bracket %s)',
    async (small) => {
      let unlock!: () => void;
      const locking = new Promise<never[]>((resolve) => {
        unlock = () => resolve([]);
      });
      const query = {
        select: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        for: jest.fn().mockReturnValue(locking),
      };
      let commit!: () => void;
      const committing = new Promise<void>((resolve) => {
        commit = resolve;
      });
      const transaction = jest.fn(async (run) => {
        const results = await run(query);
        await committing;
        return results;
      });
      const queue = new CutConfirmations({ transaction } as never);
      const [first, second] = small ? bracket() : podium().slice(2);
      const a = queue.confirm(first, small);
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(query.for).toHaveBeenCalledWith('update');
      const b = queue.confirm(second, small);
      unlock();
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(transaction).toHaveBeenCalledTimes(1);
      const c = queue.confirm(second, small);
      commit();
      expect(await Promise.all([a, b, c])).toEqual([false, false, false]);
      expect(transaction).toHaveBeenCalledTimes(2);
    },
  );

  it('isolates phases and clears a failed BEGIN without retrying', async () => {
    const transaction = jest.fn().mockRejectedValue(new Error('offline'));
    const queue = new CutConfirmations({ transaction } as never);
    const [a, b] = bracket();
    const results = await Promise.allSettled([
      queue.confirm(a),
      queue.confirm(b),
      queue.confirm({ ...a, phaseId: 5 }),
    ]);
    expect(results.map((x) => x.status)).toEqual([
      'rejected',
      'rejected',
      'rejected',
    ]);
    expect(transaction).toHaveBeenCalledTimes(2);
    await expect(queue.confirm(a)).rejects.toThrow('offline');
    expect(transaction).toHaveBeenCalledTimes(3);
  });
});
