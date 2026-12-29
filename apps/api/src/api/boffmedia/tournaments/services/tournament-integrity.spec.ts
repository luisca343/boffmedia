import { GroupView, Standing } from '../entities/standings.entity';
import { BracketService } from './bracket.service';
import { EntryService } from './entry.service';
import { StandingsService } from './standings.service';
import { TournamentsService } from './tournaments.service';
import { AdvancementService } from './advancement.service';
import { TournamentsFacadeService } from '../tournaments.facade.service';

// Only persistence and outbound messages are fakes. A transaction restores the
// last committed state on error, so an earlier, independent commit is observable.
function fixture(n = 4) {
  const state: any = {
    tournament: {
      id: 1,
      status: 'registration',
      format: 'swiss',
      bestOf: 3,
      teamsheetRequired: true,
      registrationOpen: true,
      checkInOpen: true,
    },
    players: Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      status: 'active',
      checkedInAt: new Date(),
      teamsheet: '[{"name":"Pika"}]',
    })),
    phases: [
      {
        id: 1,
        tournamentId: 1,
        phaseOrder: 1,
        format: 'swiss',
        status: 'pending',
        tiebreakProfile: 'resistance',
      },
    ],
    entrants: [],
    matches: [],
    groups: [],
  };
  const repo: any = {
    transaction: async (run: any) => {
      const snapshot = structuredClone(state);
      try {
        return await run(repo);
      } catch (err) {
        Object.assign(state, snapshot);
        throw err;
      }
    },
    findById: async () => state.tournament,
    findByIdRow: async () => state.tournament,
    lockTournament: async () => state.tournament,
    update: async (_: number, patch: any) =>
      Object.assign(state.tournament, patch),
    listParticipants: async () => state.players,
    listPhases: async () => state.phases,
    listGroups: async () => state.groups,
    listMatches: async () => state.matches,
    listMatchesByPhase: async (id: number) =>
      state.matches.filter((m: any) => m.phaseId === id),
    deleteMatchesByPhase: async (id: number) => {
      state.matches = state.matches.filter((m: any) => m.phaseId !== id);
    },
    listPhaseEntrantsForTournament: async () => state.entrants,
    listRoster: async () => [],
    findHandlesByUserIds: async () => new Map(),
    listPhaseEntrants: async (id: number) =>
      state.entrants.filter((e: any) => e.phaseId === id),
    clearPhaseEntrants: async () => {
      state.entrants = [];
    },
    addPhaseEntrants: async (rows: any[]) => state.entrants.push(...rows),
    updatePhase: async (id: number, patch: any) =>
      Object.assign(state.phases[id - 1], patch),
    updateParticipant: async (id: number, patch: any) =>
      Object.assign(state.players[id - 1], patch),
    setSeeds: async (rows: any[]) =>
      rows.forEach((r) => Object.assign(state.players[r.id - 1], r)),
    eliminateParticipants: async (_: number, ids: number[]) =>
      ids.forEach((id) => (state.players[id - 1].status = 'eliminated')),
    insertMatches: jest.fn(async (rows: any[]) => {
      for (const row of rows)
        state.matches.push({ ...row, id: state.matches.length + 1 });
    }),
    insertMatch: async (match: any) =>
      state.matches.push({ ...match, id: state.matches.length + 1 }),
    assignOrphanMatchesToPhase: async (_: number, id: number) => {
      for (const match of state.matches) match.phaseId ??= id;
    },
  };
  const entry = new EntryService(repo);
  const standings = new StandingsService(repo, entry);
  const messages: any = {
    notifyStart: jest.fn(),
    announceStart: jest.fn(),
    notifyChampion: jest.fn(),
    announceChampion: jest.fn(),
    notifyRoundReady: jest.fn(),
    flushReady: jest.fn(),
    settleExpiredProposals: jest.fn(),
  };
  const bracket = new BracketService(repo, messages, entry);
  const advancement = new AdvancementService(repo, bracket, messages);
  const tournaments = new TournamentsService(repo);
  const facade = new TournamentsFacadeService(
    tournaments,
    null!,
    bracket,
    messages,
    standings,
    null!,
    advancement,
    messages,
    messages,
    messages,
    repo,
    entry,
  );
  const detail = () => standings.buildDetail(state.tournament);
  const generate = (preview = false) => facade.generate(1, { preview });
  const status = (value: 'live' | 'completed') =>
    facade.setStatus(1, { status: value });
  const finishRound = () => {
    for (const m of state.matches)
      Object.assign(m, {
        status: 'completed',
        winnerParticipantId: m.topParticipantId,
        topScore: 2,
        botScore: 0,
      });
  };
  return {
    state,
    repo,
    detail,
    generate,
    status,
    finishRound,
    advancement,
    messages,
  };
}

describe('tournament integrity', () => {
  it('rejects publishing a preview when a seeded player lacks entry requirements', async () => {
    const f = fixture();
    await f.generate(true);
    f.state.players[0].teamsheet = null;
    await expect(f.status('live')).rejects.toThrow();
    expect(f.state.tournament.status).toBe('registration');
    expect(f.messages.notifyStart).not.toHaveBeenCalled();
    await f.generate(true);
    expect(f.state.matches).toHaveLength(2);
  });
  it('plays all nine plus five VGC rounds and seeds Top 8 with a bronze playoff', async () => {
    const f = fixture(512);
    const { state, repo } = f;
    const first = state.phases[0];
    Object.assign(first, {
      rounds: 9,
      advanceType: 'record',
      advanceMaxLosses: 2,
    });
    state.phases.push(
      {
        ...first,
        id: 2,
        phaseOrder: 2,
        rounds: 5,
        carryStandings: true,
        advanceType: 'top_or_record',
        advanceCount: 8,
      },
      {
        ...first,
        id: 3,
        phaseOrder: 3,
        format: 'single',
        rounds: null,
        advanceType: null,
        thirdPlace: true,
      },
    );
    repo.findMatch = async (id: number) => state.matches[id - 1];
    repo.updateMatch = async (id: number, patch: any) =>
      Object.assign(state.matches[id - 1], patch);
    repo.setMatchStatus = async (id: number, status: string) =>
      repo.updateMatch(id, { status });
    const opponents = new Set<string>();
    for (const [phase, rounds, field, cut] of [
      [1, 9, 512, 46],
      [2, 5, 46, 8],
    ]) {
      for (let r = 1; r <= rounds; r++) {
        if (phase === 1 || r > 1) await f.generate();
        const matches = state.matches.filter(
          (m: any) => m.phaseId === phase && m.roundNumber === r,
        );
        const seats = new Set<number>();
        for (const m of matches) {
          const pair = [m.topParticipantId, m.botParticipantId];
          pair.forEach((id) => seats.add(id));
          opponents.add(pair.sort().join('-'));
          Object.assign(m, {
            status: 'completed',
            winnerParticipantId: m.topParticipantId,
            topScore: 2,
            botScore: m.position % 2,
          });
        }
        expect(matches).toHaveLength(field / 2);
        expect(seats.size).toBe(field);
      }
      const result = await f.advancement.advance(1);
      expect(result.qualifiedCount).toBe(cut);
    }
    expect(opponents.size).toBe(9 * 256 + 5 * 23);
    const knockout = state.matches.filter((m: any) => m.phaseId === 3);
    expect(knockout).toHaveLength(8);
    expect(knockout.filter((m: any) => m.status === 'ready')).toHaveLength(4);
    expect(knockout.filter((m: any) => m.bracket === 'third')).toHaveLength(1);
  });

  it('batches a 256-player draw with distinct seats and one round notification', async () => {
    const f = fixture(256);
    await f.generate();
    expect(f.repo.insertMatches).toHaveBeenCalledTimes(1);
    expect(f.messages.notifyRoundReady).toHaveBeenCalledTimes(1);
    expect(f.messages.notifyRoundReady.mock.calls[0][1]).toHaveLength(128);
    expect(
      new Set(
        f.state.matches.flatMap((m: any) => [
          m.topParticipantId,
          m.botParticipantId,
        ]),
      ).size,
    ).toBe(256);
  });
  it('publishes the same preview once, closing both windows and notifying after commit', async () => {
    const f = fixture();
    await f.generate(true);
    const matches = structuredClone(f.state.matches);
    await f.status('live');
    await f.status('live');
    expect(f.state.matches).toEqual(matches);
    expect(f.state.tournament).toMatchObject({
      status: 'live',
      checkInOpen: false,
      registrationOpen: false,
    });
    expect(f.messages.notifyStart).toHaveBeenCalledTimes(1);
  });
  it('avoids the same first-round opponents when carrying standings into day two', async () => {
    const f = fixture();
    Object.assign(f.state.phases[0], { rounds: 1, advanceType: 'all' });
    f.state.phases.push({
      ...f.state.phases[0],
      id: 2,
      phaseOrder: 2,
      carryStandings: true,
    });
    await f.generate();
    f.finishRound();
    await f.advancement.advance(1);
    expect(
      f.state.matches
        .slice(2)
        .map((m: any) => [
          m.roundNumber,
          m.topParticipantId,
          m.botParticipantId,
        ]),
    ).toEqual([
      [1, 1, 2],
      [1, 3, 4],
    ]);
  });
  it('completes a full default Swiss after publication and three rounds', async () => {
    const f = fixture(8);
    await f.generate(true);
    await f.status('live');
    for (let i = 1; i <= 3; i++) {
      if (i > 1) await f.generate();
      expect(
        f.state.matches.filter((m: any) => m.roundNumber === i),
      ).toHaveLength(4);
      f.finishRound();
    }
    const before = (await f.detail()).view as { standings: Standing[] };
    const result = await f.status('completed');
    expect(result.podium.map((p) => p.id)).toEqual(
      before.standings.slice(0, 3).map((p) => p.c.id),
    );
    expect(f.messages.notifyStart).toHaveBeenCalledTimes(1);
    expect(f.messages.notifyChampion).toHaveBeenCalledTimes(1);
  });

  it('checks identities even when a replacement keeps the same headcount', async () => {
    const f = fixture();
    await f.generate(true);
    f.state.players[0].status = 'withdrew';
    f.state.players.push({ ...f.state.players[1], id: 5 });
    await expect(f.status('live')).rejects.toThrow();
    expect(f.state.tournament.checkInOpen).toBe(true);
  });

  it('refuses a preview with a missing table', async () => {
    const f = fixture();
    await f.generate(true);
    f.state.matches.pop();
    await expect(f.status('live')).rejects.toThrow();
  });

  it('does not drop the entire field for a leaderboard without entrants', async () => {
    const f = fixture();
    f.state.tournament.format = f.state.phases[0].format = 'leaderboard';
    for (const p of f.state.players) p.checkedInAt = null;
    await expect(f.generate()).rejects.toThrow();
    expect(f.state.tournament.checkInOpen).toBe(true);
  });

  it('refuses to go live without a generated field', async () => {
    await expect(fixture().status('live')).rejects.toThrow();
  });
  it('rolls back drops and windows if too few players or a later write fails', async () => {
    const f = fixture(2);
    f.state.players[1].checkedInAt = null;
    const before = structuredClone(f.state);
    await expect(f.generate()).rejects.toThrow();
    expect(f.state).toEqual(before);
    const other = fixture();
    other.repo.insertMatches = async () => {
      throw new Error('write failed');
    };
    await expect(other.generate()).rejects.toThrow('write failed');
    expect(other.state.tournament.checkInOpen).toBe(true);
    expect(other.state.entrants).toHaveLength(0);
  });
  it('keeps equally sized groups separate with no results', async () => {
    const f = fixture();
    f.state.tournament.format = f.state.phases[0].format = 'groups';
    f.state.groups = [
      { id: 1, order: 1 },
      { id: 2, order: 2 },
    ];
    for (const p of f.state.players) p.groupId = p.id <= 2 ? 1 : 2;
    const groups = ((await f.detail()).view as { groups: GroupView[] }).groups;
    expect(groups.map((g) => g.standings.map((r) => r.c.id))).toEqual([
      ['1', '2'],
      ['3', '4'],
    ]);
  });
  it('projects only eligible entrants, keeps the original cut and disqualification', async () => {
    const f = fixture();
    Object.assign(f.state.phases[0], {
      rounds: 1,
      advanceType: 'top_n',
      advanceCount: 2,
    });
    f.state.phases.push({
      ...f.state.phases[0],
      id: 2,
      phaseOrder: 2,
      advanceType: null,
    });
    await f.generate();
    f.finishRound();
    f.state.players[0].status = 'disqualified';
    const projected = (await f.detail()).phases[0].projectedQualifierIds;
    expect(projected).toEqual(['2', '3']);
    const result = await f.advancement.advance(1);
    expect(result.qualifiedParticipantIds.map(String)).toEqual(projected);
    expect(f.state.players[0].status).toBe('disqualified');
    f.state.players[1].status = 'withdrew';
    expect((await f.detail()).phases[0].projectedQualifierIds).toEqual(
      projected,
    );
  });
  it('persists default rounds and blocks early closure, including old null targets', async () => {
    const f = fixture(8);
    await f.generate();
    expect(f.state.phases[0].rounds).toBe(3);
    f.finishRound();
    await expect(f.status('completed')).rejects.toThrow();
    f.state.phases[0].rounds = null;
    await expect(f.status('completed')).rejects.toThrow();
    expect(f.state.tournament.status).toBe('live');
  });
  it('uses resistance for single-phase Swiss, and closes with the same winner', async () => {
    const f = fixture(8);
    f.state.phases[0].rounds = 2;
    await f.generate();
    await expect(f.status('completed')).rejects.toThrow();
    f.state.matches = [
      [1, 5, 0],
      [2, 6, 1],
      [3, 7, 1],
      [4, 8, 0],
      [1, 2, 0],
      [3, 4, 1],
      [6, 5, 0],
      [7, 8, 0],
    ].map(([a, b, y], i) => ({
      id: i + 1,
      phaseId: 1,
      roundNumber: 1 + Math.floor(i / 4),
      bracket: 'swiss',
      position: i % 4,
      topParticipantId: a,
      botParticipantId: b,
      winnerParticipantId: a,
      topScore: 2,
      botScore: y,
      status: 'completed',
    }));
    expect(
      ((await f.detail()).view as { standings: Standing[] }).standings[0].c.id,
    ).toBe('3');
    const closed = await f.status('completed');
    expect(closed.podium[0].id).toBe('3');
    expect(closed.phases[0].status).toBe('completed');
    expect(f.messages.notifyChampion).toHaveBeenCalledTimes(1);
  });
  it('refuses to close a non-final phase even with all results', async () => {
    const f = fixture();
    f.state.phases[0].rounds = 1;
    f.state.phases.push({ ...f.state.phases[0], id: 2, phaseOrder: 2 });
    await f.generate();
    f.finishRound();
    await expect(f.status('completed')).rejects.toThrow();
    expect(f.state.tournament.status).toBe('live');
    expect(f.state.phases[1].status).toBe('pending');
  });
  it('does not crown an entrant without a mark, even for negative scores', async () => {
    const f = fixture();
    f.state.tournament.format = f.state.phases[0].format = 'leaderboard';
    await f.generate();
    await expect(f.status('completed')).rejects.toThrow();
    f.state.players[2].score = -1;
    expect((await f.status('completed')).champion?.id).toBe('3');
  });
  it('ranks time ascending and ignores missing times for the podium', async () => {
    const f = fixture();
    f.state.tournament.format = f.state.phases[0].format = 'leaderboard';
    f.state.tournament.metric = 'time';
    await f.generate();
    f.state.players[0].score = 10;
    f.state.players[1].score = 20;
    const result = await f.advancement.advance(1);
    expect(result.championParticipantId).toBe(1);
    expect((await f.detail()).podium.map((c) => c.id)).toEqual(['1', '2']);
  });
});

describe('Swiss rematch repair', () => {
  const bracket = new BracketService(null!, null!, null!);
  const pair = (ids: number[], played: string[], byes: number[] = []) =>
    bracket['swissPairing'](ids, new Set(played), new Set(byes));
  it('exchanges the nearest table without disturbing the leading pair', () => {
    expect(pair([1, 2, 3, 4, 5, 6], ['5-6'])).toEqual([
      [1, 2],
      [3, 5],
      [4, 6],
    ]);
  });
  it('tries both orientations and preserves the lowest eligible bye', () => {
    expect(pair([1, 2, 3, 4, 5], ['1-3', '3-5'], [5])).toEqual([
      [1, 5],
      [2, 3],
      [4, null],
    ]);
  });
  it('keeps a full pairing when no exchange is possible', () => {
    expect(pair([1, 2, 3, 4], ['1-3', '1-4', '3-4'])).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});
