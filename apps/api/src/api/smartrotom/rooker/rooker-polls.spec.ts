import { RookerService } from './rooker.service';
import { RookerRepository } from './rooker.repository';
import { RookerPollsService } from './services/rooker-polls.service';
import { RookerSafetyService } from './services/rooker-safety.service';

const ME = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const HOUR = 60 * 60 * 1000;

const future = () => new Date(Date.now() + HOUR);
const past = () => new Date(Date.now() - HOUR);

describe('RookerPollsService.validate (RF-91)', () => {
  const service = new RookerPollsService({} as never);

  it('keeps 2 to 4 filled options and turns the duration into expires_at', () => {
    const before = Date.now();
    const out = service.validate({
      options: [' Sí ', 'No', '', '  '],
      duration: '3d',
    });
    expect(out.options).toEqual(['Sí', 'No']);
    const ms = out.expiresAt.getTime() - before;
    expect(ms).toBeGreaterThanOrEqual(3 * 24 * HOUR);
    expect(ms).toBeLessThan(3 * 24 * HOUR + 5000);
  });

  it('refuses fewer than two filled options and more than four', () => {
    expect(() =>
      service.validate({ options: ['solo', ' '], duration: '1d' }),
    ).toThrow();
    expect(() =>
      service.validate({ options: ['a', 'b', 'c', 'd', 'e'], duration: '1d' }),
    ).toThrow();
  });

  it('refuses an option over 40 characters', () => {
    expect(() =>
      service.validate({ options: ['a', 'x'.repeat(41)], duration: '1w' }),
    ).toThrow();
    expect(
      service.validate({ options: ['a', 'x'.repeat(40)], duration: '1w' })
        .options,
    ).toHaveLength(2);
  });
});

describe('RookerPollsService.validate: duplicate options (F7)', () => {
  const service = new RookerPollsService({} as never);

  it('rejects the same option twice, ignoring case and surrounding spaces (400)', () => {
    expect(() =>
      service.validate({ options: ['Sí', ' sí '], duration: '1d' }),
    ).toThrow(/repeat/);
    expect(() =>
      service.validate({ options: ['a', 'b', 'A'], duration: '1d' }),
    ).toThrow(/repeat/);
  });

  it('keeps distinct options', () => {
    expect(
      service.validate({ options: ['Sí', 'No'], duration: '1d' }).options,
    ).toEqual(['Sí', 'No']);
  });
});

describe('RookerPollsService.vote', () => {
  const make = (poll: unknown, inserted = true) => {
    const repo = {
      findPoll: jest.fn().mockResolvedValue(poll),
      insertVote: jest.fn().mockResolvedValue(inserted),
    };
    return { repo, service: new RookerPollsService(repo as never) };
  };
  const open = { postId: 1, options: ['a', 'b'], expiresAt: future() };

  it('stores the first vote', async () => {
    const { repo, service } = make(open);
    await service.vote(1, ME, 1);
    expect(repo.insertVote).toHaveBeenCalledWith(1, ME, 1);
  });

  it('answers 409 to a second vote', async () => {
    const { service } = make(open, false);
    await expect(service.vote(1, ME, 0)).rejects.toMatchObject({ status: 409 });
  });

  it('answers 409 on a closed poll without writing', async () => {
    const { repo, service } = make({ ...open, expiresAt: past() });
    await expect(service.vote(1, ME, 0)).rejects.toMatchObject({ status: 409 });
    expect(repo.insertVote).not.toHaveBeenCalled();
  });

  it('answers 404, not «already voted», when the poll vanished mid-request', async () => {
    const { repo, service } = make(open, false);
    repo.findPoll.mockResolvedValueOnce(open).mockResolvedValueOnce(null);
    await expect(service.vote(1, ME, 0)).rejects.toMatchObject({ status: 404 });
  });

  it('answers 400 to an option that does not exist and 404 without a poll', async () => {
    await expect(make(open).service.vote(1, ME, 2)).rejects.toMatchObject({
      status: 400,
    });
    await expect(make(null).service.vote(1, ME, 0)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('RookerService.vote: a block in either direction (F6)', () => {
  // The real safety service decides; only the block lookup is a stub.
  const run = async (rel: { viewerBlocked: boolean; blockedYou: boolean }) => {
    const polls = { vote: jest.fn() };
    const blocks = {
      relationBetween: jest
        .fn()
        .mockResolvedValue({ viewerMuted: false, ...rel }),
    };
    const repo = {
      findPost: jest.fn().mockResolvedValue({ id: 5, uuid: OTHER }),
    };
    const service = new RookerService(
      repo as never,
      {} as never,
      {} as never,
      new RookerSafetyService(blocks as never),
      polls as never,
    );
    return { polls, result: service.vote(5, ME, 0) };
  };

  it.each([
    [
      'the voter blocked the author',
      { viewerBlocked: true, blockedYou: false },
    ],
    [
      'the author blocked the voter',
      { viewerBlocked: false, blockedYou: true },
    ],
  ])('403 and no vote written when %s', async (_name, rel) => {
    const { polls, result } = await run(rel);
    await expect(result).rejects.toMatchObject({ status: 403 });
    expect(polls.vote).not.toHaveBeenCalled();
  });
});

describe('RookerRepository poll and quote views', () => {
  // The two read rules are pure; the repository is built with no database on purpose.
  const repo = new RookerRepository(
    {} as never,
    {} as never,
    {} as never,
  ) as unknown as {
    pollOf: RookerRepository['hydrate'] extends never
      ? never
      : (...a: unknown[]) => {
          counts: number[] | null;
          total: number | null;
          myVote: number | null;
          closed: boolean;
        } | null;
    quoteOf: (...a: unknown[]) => { missing: boolean; post: unknown } | null;
  };
  const post = { id: 9, uuid: OTHER };
  const tallies = new Map([
    ['9:0', 3],
    ['9:1', 1],
  ]);
  const openPoll = { options: ['a', 'b'], expiresAt: future() };

  it('hides results from a reader who has not voted', () => {
    const view = repo.pollOf(post, openPoll, tallies, new Map(), ME);
    expect(view).toMatchObject({
      counts: null,
      total: null,
      myVote: null,
      closed: false,
    });
  });

  it('shows results after the reader voted', () => {
    const view = repo.pollOf(post, openPoll, tallies, new Map([[9, 1]]), ME);
    expect(view).toMatchObject({ counts: [3, 1], total: 4, myVote: 1 });
  });

  it('shows results to the author at once', () => {
    const view = repo.pollOf(post, openPoll, tallies, new Map(), OTHER);
    expect(view).toMatchObject({ counts: [3, 1], total: 4, myVote: null });
  });

  it('shows results to everyone, guests included, once the poll closed', () => {
    const view = repo.pollOf(
      post,
      { ...openPoll, expiresAt: past() },
      tallies,
      new Map(),
    );
    expect(view).toMatchObject({ counts: [3, 1], total: 4, closed: true });
  });

  it('reports zero for options nobody picked', () => {
    const view = repo.pollOf(post, openPoll, new Map(), new Map(), OTHER);
    expect(view).toMatchObject({ counts: [0, 0], total: 0 });
  });

  it('a trino with no poll has none', () => {
    expect(repo.pollOf(post, undefined, tallies, new Map(), ME)).toBeNull();
  });

  it('a quote of a deleted or hidden trino renders missing', () => {
    expect(repo.quoteOf(5, true, new Map())).toEqual({
      missing: true,
      post: null,
    });
  });

  it('a quote of a visible trino carries it; no quote or a nested pass has none', () => {
    const quoted = { id: 5 };
    expect(repo.quoteOf(5, true, new Map([[5, quoted]]))).toEqual({
      missing: false,
      post: quoted,
    });
    expect(repo.quoteOf(null, true, new Map())).toBeNull();
    expect(repo.quoteOf(5, false, new Map([[5, quoted]]))).toBeNull();
  });

  it('a quote of an author the reader muted or blocked renders missing', () => {
    const quoted = { id: 5, author: { uuid: OTHER } };
    expect(
      repo.quoteOf(5, true, new Map([[5, quoted]]), new Set([OTHER])),
    ).toEqual({ missing: true, post: null });
    expect(
      repo.quoteOf(5, true, new Map([[5, quoted]]), new Set(['someone-else'])),
    ).toEqual({ missing: false, post: quoted });
  });
});

describe('RookerService.createPost: quote, poll and the one-attachment rule', () => {
  const quotedRow = { id: 5, uuid: OTHER };
  const build = (found: unknown = quotedRow) => {
    const repo = {
      findPost: jest.fn().mockResolvedValue(found),
      createPost: jest.fn().mockResolvedValue(11),
      insertHashtags: jest.fn(),
      softDelete: jest.fn(),
      hydrate: jest.fn().mockResolvedValue([{ id: 11 }]),
    };
    const polls = {
      validate: jest
        .fn()
        .mockReturnValue({ options: ['a', 'b'], expiresAt: future() }),
      create: jest.fn(),
    };
    const notify = { reply: jest.fn(), mentions: jest.fn() };
    const safety = { assertNotBlocked: jest.fn() };
    const service = new RookerService(
      repo as never,
      notify as never,
      {} as never,
      safety as never,
      polls as never,
    );
    return { repo, polls, service };
  };
  const poll = { options: ['a', 'b'], duration: '1d' as const };

  it('refuses two attachments with 400 and writes nothing', async () => {
    const { repo, service } = build();
    await expect(
      service.createPost({ uuid: ME, text: 'x', captureId: 3, poll } as never),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.createPost({
        uuid: ME,
        mediaUrl: '/a.png',
        replayId: 2,
      } as never),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.createPost).not.toHaveBeenCalled();
  });

  it('allows a quote next to a capture', async () => {
    const { repo, service } = build();
    await service.createPost({
      uuid: ME,
      text: 'mira',
      captureId: 3,
      quoteId: 5,
    } as never);
    expect(repo.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ captureId: 3, quoteId: 5 }),
    );
  });

  it('allows a quote with no comment, and refuses a poll with no question', async () => {
    const { repo, service } = build();
    await service.createPost({ uuid: ME, quoteId: 5 } as never);
    expect(repo.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ quoteId: 5, text: null }),
    );
    await expect(
      service.createPost({ uuid: ME, poll } as never),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('stores the poll with the trino', async () => {
    const { polls, service } = build();
    await service.createPost({ uuid: ME, text: '¿cuál?', poll } as never);
    expect(polls.create).toHaveBeenCalledWith(
      11,
      expect.objectContaining({ options: ['a', 'b'] }),
    );
  });

  it('takes the trino back down when its poll cannot be stored', async () => {
    const { repo, polls, service } = build();
    polls.create.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.createPost({ uuid: ME, text: '¿cuál?', poll } as never),
    ).rejects.toThrow('db down');
    expect(repo.softDelete).toHaveBeenCalledWith(11);
  });

  it('answers 404 when the quoted trino is deleted, hidden or missing', async () => {
    const { repo, service } = build(null);
    await expect(
      service.createPost({ uuid: ME, text: 'x', quoteId: 5 } as never),
    ).rejects.toMatchObject({ status: 404 });
    expect(repo.createPost).not.toHaveBeenCalled();
  });
});
