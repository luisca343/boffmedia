import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MatchReportService } from './match-report.service';
import { TournamentsFacadeService } from '../tournaments.facade.service';
import { previewVgc, sheetProblems } from '../teamsheet-validation';
import { TournamentsRepository } from '../repositories/tournaments.repository';

describe('Tournament operations', () => {
  const match = {
    id: 1,
    tournamentId: 2,
    topParticipantId: 3,
    botParticipantId: 4,
    status: 'live',
    proposalState: 'pending',
    proposalExpiresAt: new Date(1),
  };
  function setup() {
    const repo = {
      findParticipantByUser: jest
        .fn()
        .mockResolvedValue({ id: 3, name: 'Vega' }),
      findMatch: jest.fn().mockResolvedValue(match),
      requestJudgeOnce: jest.fn().mockResolvedValue(true),
      addSystemMessage: jest.fn(),
      claimExpiredProposal: jest.fn(),
      reportContext: jest.fn().mockResolvedValue({
        match,
        t: { id: 2 },
        top: { id: 3, userId: 30, status: 'active' },
        bot: { id: 4, userId: 40, status: 'active' },
      }),
    };
    const service = new MatchReportService(
      repo as never,
      {} as never,
      {} as never,
    );
    return { repo, service };
  }
  it('does not duplicate the judge message after reconnecting', async () => {
    const { repo, service } = setup();
    await service.requestJudge(2, 1, 30, false);
    repo.findMatch.mockResolvedValue({
      ...match,
      judgeRequestedAt: new Date(),
    });
    await service.requestJudge(2, 1, 30, false);
    expect(repo.requestJudgeOnce).toHaveBeenCalledTimes(1);
    expect(repo.addSystemMessage).toHaveBeenCalledTimes(1);
  });
  it('does not report a successful call if another judge closed the match', async () => {
    const { repo, service } = setup();
    repo.requestJudgeOnce.mockResolvedValue(false);
    repo.findMatch
      .mockResolvedValueOnce(match)
      .mockResolvedValueOnce(match)
      .mockResolvedValue({ ...match, status: 'completed' });
    await expect(service.requestJudge(2, 1, 30, false)).rejects.toThrow(
      BadRequestException,
    );
    expect(repo.addSystemMessage).not.toHaveBeenCalled();
  });
  it.each(['disqualified', 'withdrew', 'dropped'])(
    'blocks self-report against a %s opponent',
    async (status) => {
      const { repo, service } = setup();
      repo.reportContext.mockResolvedValue({
        match,
        t: { id: 2 },
        top: { userId: 30 },
        bot: { userId: 40, status },
      });
      await expect(service.confirm(2, 1, 30, { accept: true })).rejects.toThrow(
        'judge',
      );
      expect(repo.claimExpiredProposal).not.toHaveBeenCalled();
    },
  );
  it('keeps a pending judge call from lazy expiry', async () => {
    const { repo, service } = setup();
    repo.reportContext.mockResolvedValue({
      match: {
        ...match,
        judgeRequestedAt: new Date(),
        proposedByParticipantId: 3,
      },
      t: { id: 2 },
      top: { id: 3, userId: 30 },
      bot: { id: 4, userId: 40 },
    });
    await expect(service.confirm(2, 1, 30, { accept: true })).rejects.toThrow(
      BadRequestException,
    );
    expect(repo.claimExpiredProposal).not.toHaveBeenCalled();
  });
  it('hides private matches even before lazy settlement', async () => {
    const repo = {
      findBySlug: jest.fn().mockResolvedValue({ id: 2, eventId: 10 }),
      canViewEvent: jest.fn().mockResolvedValue(false),
      findMatch: jest.fn(),
    };
    const service = new MatchReportService(
      repo as never,
      {} as never,
      {} as never,
    );
    await expect(service.getMatchDetail('private', 1)).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.findMatch).not.toHaveBeenCalled();
  });
  it('checks private event membership and denies missing parents', async () => {
    const repo = new TournamentsRepository({} as never);
    jest
      .spyOn(repo, 'findEventContext')
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue({ visibility: 'private' } as never);
    const check = jest
      .spyOn(repo, 'hasActiveEventMembership')
      .mockResolvedValue(true);
    expect(await repo.canViewEvent(12, 1)).toBe(false);
    expect(await repo.canViewEvent(12)).toBe(false);
    expect(await repo.canViewEvent(12, 1)).toBe(true);
    expect(check).toHaveBeenCalledTimes(1);
  });
  function facade() {
    const repo = {
      canViewEvent: jest.fn().mockResolvedValue(true),
      broadcastMatch: jest.fn().mockResolvedValue({
        status: 'live',
        topScore: 1,
        botScore: 2,
        position: 0,
      }),
    };
    const standings = { listMatchViews: jest.fn() };
    const tournaments = {
      getById: jest.fn(),
      getMetaBySlug: jest.fn().mockResolvedValue({ id: 2, status: 'live' }),
    };
    const service = Object.assign(
      Object.create(TournamentsFacadeService.prototype),
      { repo, standings, tournaments },
    ) as TournamentsFacadeService;
    return { repo, standings, service };
  }
  it('publishes neither tentative scores nor private tables', async () => {
    const { repo, service } = facade();
    expect(await service.broadcast('cup', 1)).toEqual({
      status: 'live',
      topScore: null,
      botScore: null,
      table: 1,
    });
    repo.canViewEvent.mockResolvedValue(false);
    await expect(service.broadcast('cup', 1)).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.broadcastMatch).toHaveBeenCalledTimes(1);
  });
  it('sorts disputes first, excludes closed tables and lists a disputed judge call once', async () => {
    const { standings, service } = facade();
    standings.listMatchViews.mockResolvedValue([
      { id: 1, status: 'live', judgeRequestedAt: '2026-03-01' },
      { id: 2, status: 'completed', judgeRequestedAt: '2026-02-01' },
      {
        id: 3,
        status: 'ready',
        proposalState: 'disputed',
        judgeRequestedAt: '2026-04-01',
      },
      { id: 4, status: 'live', judgeRequestedAt: '2026-01-01' },
    ]);
    expect((await service.incidents(2)).map((m) => m.id)).toEqual([3, 4, 1]);
  });
});
describe('VGC sheets', () => {
  const mons = [
    'Venusaur',
    'Arcanine',
    'Snorlax',
    'Gyarados',
    'Clefable',
    'Dragonite',
  ].map((name, i) => ({
    name,
    moves: ['Protect'],
    ability: [
      'Chlorophyll',
      'Intimidate',
      'Thick Fat',
      'Intimidate',
      'Unaware',
      'Multiscale',
    ][i],
  }));
  it('checks species, items, slots and moves', () => {
    expect(sheetProblems(mons, true)).toEqual([]);
    expect(sheetProblems(mons.slice(0, 3), true)).not.toEqual([]);
    expect(
      sheetProblems(
        [
          { ...mons[0], slot: 2, item: 'Life Orb' },
          { ...mons[1], item: 'life-orb', moves: ['Protect', 'protect'] },
          mons[2],
          mons[2],
        ],
        true,
      ),
    ).toHaveLength(4);
  });
  it('only accepts registered VGC formats', () => {
    expect(() => previewVgc('gen9ou', mons)).toThrow(BadRequestException);
    expect(previewVgc('gen9championsvgc2026regmb', mons)).toEqual({
      ok: true,
      problems: [],
    });
    expect(previewVgc('gen9vgc2025regi', mons)).toEqual({
      ok: true,
      problems: [],
    });
    expect(
      previewVgc('gen9vgc2025regi', [
        { ...mons[0], ability: 'Drizzle' },
        ...mons.slice(1),
      ]).ok,
    ).toBe(false);
  });
});

it('retains the initial judge timestamp if a pending result is disputed later', async () => {
  const update = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockResolvedValue([{ affectedRows: 1 }]),
  };
  const repo = new TournamentsRepository(update as never);
  expect(await repo.claimDispute(1, 2, new Date())).toBe(true);
  const statement = new MySqlDialect().sqlToQuery(
    update.set.mock.calls[0][0].judgeRequestedAt,
  );
  expect(statement.sql).toContain('coalesce(');
  expect(statement.sql).toContain('judge_requested_at');
});

it('limits incident chat to visible open incidents for content staff', async () => {
  const match = {
    tournamentId: 2,
    status: 'ready',
    judgeRequestedAt: new Date(),
  };
  const repo = {
    findParticipantByUser: jest.fn().mockResolvedValue(null),
    findMatch: jest.fn().mockResolvedValue(match),
    findById: jest.fn().mockResolvedValue({ eventId: 1 }),
    canViewEvent: jest
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true),
    listMatchMessages: jest.fn().mockResolvedValue([]),
  };
  const service = new MatchReportService(
    repo as never,
    {} as never,
    {} as never,
  );
  const read = () => service.listMessages(2, 1, 50, 'incident');
  await expect(read()).rejects.toThrow('restricted');
  await expect(read()).resolves.toEqual([]);
  match.status = 'completed';
  await expect(read()).rejects.toThrow('restricted');
  expect(repo.listMatchMessages).toHaveBeenCalledTimes(1);
});

it('separates regulation warnings from incomplete registered sheets', () => {
  const mons = ['Gengar', 'Pikachu', 'Raichu', 'Pikachu'].map((name, i) => ({
    name,
    slot: i + 1,
    item: 'Leftovers',
    ability: 'Static',
    moves: ['Protect', 'Protect'],
  }));
  expect(sheetProblems(mons, true, true)).toEqual([]);
  expect(previewVgc('gen9vgc2025regi', mons).ok).toBe(false);
  expect(
    sheetProblems(
      mons.map((m) => ({ ...m, ability: '' })),
      true,
      true,
    ),
  ).toHaveLength(4);
  expect(sheetProblems(mons.slice(1), true, true)).not.toEqual([]);
});
