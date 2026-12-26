import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { ConsultasService } from './consultas.service';

const ALCALDE = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const ANA = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const BEN = 'cccccccc-3333-4333-8333-cccccccccccc';

const HOUR = 3600 * 1000;
const citizen = (mcUuid?: string) => ({ mcUuid, roles: [] as string[] }) as any;
const agente = {
  mcUuid: ALCALDE,
  roles: [USER_ROLES.WINGULL2_GOBIERNO],
} as any;

// An in-memory repository with the real rules the SQL gives: one row per (consulta, voter).
function build(over: { status?: 'open' | 'closed'; expiresAt?: Date } = {}) {
  const consulta = {
    id: 1,
    code: 'CON-1',
    question: '¿Abrimos un segundo mercado?',
    context: 'Hay demasiada cola en el mercado actual.',
    options: ['Sí', 'No', 'Quizá'],
    status: over.status ?? 'open',
    expiresAt: over.expiresAt ?? new Date(Date.now() + HOUR),
    createdByUuid: ALCALDE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const votes = new Map<string, number>(); // voter -> choice
  const repo = {
    list: jest.fn(async () => [consulta]),
    find: jest.fn(async (id: number) =>
      id === 1 || id === 2 ? { ...consulta, id } : null,
    ),
    create: jest.fn(async (d: any) => ({ ...consulta, ...d, id: 2 })),
    close: jest.fn(async () => {
      if (consulta.status === 'closed') return false;
      consulta.status = 'closed';
      return true;
    }),
    countVotes: jest.fn(async () => {
      const per = new Map<number, number>();
      for (const c of votes.values()) per.set(c, (per.get(c) ?? 0) + 1);
      return new Map([[1, per]]);
    }),
    votesOf: jest.fn(async (voter: string) =>
      votes.has(voter) ? new Map([[1, votes.get(voter)!]]) : new Map(),
    ),
    upsertVote: jest.fn(async (_id: number, voter: string, choice: number) => {
      votes.set(voter, choice);
    }),
  };
  const audit = { log: jest.fn() };
  const service = new ConsultasService(
    repo as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    audit as any,
  );
  return { service, repo, audit, votes, consulta };
}

const input = (over: Record<string, unknown> = {}) =>
  ({
    question: '¿Abrimos un segundo mercado?',
    context: 'Hay demasiada cola en el mercado actual.',
    options: ['Sí', 'No', 'Quizá'],
    expiresAt: new Date(Date.now() + HOUR).toISOString(),
    ...over,
  }) as any;

describe('ConsultasService.vote — one vote per citizen (RF-54, RF-55)', () => {
  it('stores the vote and then shows the counts to the voter', async () => {
    const { service, votes } = build();
    const out = await service.vote(1, { choice: 1 }, ANA, citizen(ANA));
    expect(votes.get(ANA)).toBe(1);
    expect(out.myVote).toBe(1);
    expect(out.resultsVisible).toBe(true);
    expect(out.options.map((o) => o.votes)).toEqual([0, 1, 0]);
    expect(out.totalVotes).toBe(1);
  });

  it('changing the vote replaces it: still one row per citizen', async () => {
    const { service, votes } = build();
    await service.vote(1, { choice: 0 }, ANA, citizen(ANA));
    const out = await service.vote(1, { choice: 2 }, ANA, citizen(ANA));
    expect(votes.size).toBe(1);
    expect(out.myVote).toBe(2);
    expect(out.options.map((o) => o.votes)).toEqual([0, 0, 1]);
  });

  it('refuses the same option again (400) and leaves the counts alone', async () => {
    const { service, repo } = build();
    await service.vote(1, { choice: 1 }, ANA, citizen(ANA));
    repo.upsertVote.mockClear();
    await expect(
      service.vote(1, { choice: 1 }, ANA, citizen(ANA)),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.upsertVote).not.toHaveBeenCalled();
  });

  it('refuses an option that does not exist', async () => {
    const { service, repo } = build();
    await expect(
      service.vote(1, { choice: 3 }, ANA, citizen(ANA)),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.vote(1, { choice: -1 }, ANA, citizen(ANA)),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.upsertVote).not.toHaveBeenCalled();
  });

  it('refuses a consulta closed early', async () => {
    const { service, repo } = build({ status: 'closed' });
    await expect(
      service.vote(1, { choice: 0 }, ANA, citizen(ANA)),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.upsertVote).not.toHaveBeenCalled();
  });

  it('refuses a consulta past its close time', async () => {
    const { service, repo } = build({ expiresAt: new Date(Date.now() - 1000) });
    await expect(
      service.vote(1, { choice: 0 }, ANA, citizen(ANA)),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.upsertVote).not.toHaveBeenCalled();
  });

  it('a missing consulta is a 404', async () => {
    const { service } = build();
    await expect(
      service.vote(9, { choice: 0 }, ANA, citizen(ANA)),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('ConsultasService reads — counts withheld (U9) and voter privacy', () => {
  it('withholds counts from an anonymous caller while open', async () => {
    const { service, votes } = build();
    votes.set(ANA, 0);
    const [c] = await service.list(undefined);
    expect(c.resultsVisible).toBe(false);
    expect(c.totalVotes).toBeNull();
    expect(c.options.every((o) => o.votes === null)).toBe(true);
    expect(c.myVote).toBeNull();
  });

  it('withholds counts from a signed-in citizen who has not voted', async () => {
    const { service, votes } = build();
    votes.set(ANA, 0);
    const c = await service.get(1, citizen(BEN));
    expect(c.resultsVisible).toBe(false);
    expect(c.options.every((o) => o.votes === null)).toBe(true);
  });

  it('shows counts to staff (rank >= 1) without a vote', async () => {
    const { service, votes } = build();
    votes.set(ANA, 0);
    const c = await service.get(1, agente);
    expect(c.resultsVisible).toBe(true);
    expect(c.options.map((o) => o.votes)).toEqual([1, 0, 0]);
  });

  it('shows counts to everyone once it closed early', async () => {
    const { service, votes } = build({ status: 'closed' });
    votes.set(ANA, 2);
    const c = await service.get(1, undefined);
    expect(c.status).toBe('closed');
    expect(c.options.map((o) => o.votes)).toEqual([0, 0, 1]);
  });

  it('shows counts once the close time passed, and reports it closed', async () => {
    const { service, votes } = build({
      expiresAt: new Date(Date.now() - 1000),
    });
    votes.set(ANA, 1);
    const c = await service.get(1, citizen(BEN));
    expect(c.status).toBe('closed');
    expect(c.resultsVisible).toBe(true);
  });

  it("never exposes anyone's choice but the caller's own", async () => {
    const { service, votes } = build();
    votes.set(ANA, 0);
    votes.set(BEN, 2);
    const forAna = await service.get(1, citizen(ANA));
    expect(forAna.myVote).toBe(0);
    const json = JSON.stringify(forAna);
    expect(json).not.toContain(BEN);
    expect(json).not.toContain(ANA);
    // Aggregates only: the entity has no voter list anywhere.
    expect(Object.keys(forAna)).not.toEqual(
      expect.arrayContaining(['votes', 'voters']),
    );
    expect(forAna.options.map((o) => o.votes)).toEqual([1, 0, 1]);
  });
});

describe('ConsultasService.create / close (RF-53)', () => {
  it('publishes with three distinct options and audits it', async () => {
    const { service, repo, audit } = build();
    await service.create(input(), ALCALDE);
    expect(repo.create).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: ALCALDE, action: 'create' }),
    );
  });

  it('refuses options that repeat, ignoring case', async () => {
    const { service, repo } = build();
    await expect(
      service.create(input({ options: ['Sí', 'No', 'sí'] }), ALCALDE),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a close time that is not in the future', async () => {
    const { service, repo } = build();
    await expect(
      service.create(
        input({ expiresAt: new Date(Date.now() - HOUR).toISOString() }),
        ALCALDE,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('closing early publishes the result and audits it; closing twice is a 409', async () => {
    const { service, audit, votes } = build();
    votes.set(ANA, 1);
    const out = await service.close(1, ALCALDE);
    expect(out.status).toBe('closed');
    expect(out.options.map((o) => o.votes)).toEqual([0, 1, 0]);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'close' }),
    );
    await expect(service.close(1, ALCALDE)).rejects.toMatchObject({
      status: 409,
    });
  });
});
