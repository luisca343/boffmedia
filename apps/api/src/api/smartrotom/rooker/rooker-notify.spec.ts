export {};

const ME = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const ACTOR = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const THIRD = 'cccccccc-3333-4333-8333-cccccccccccc';

jest.mock('@/config/env', () => ({
  get env() {
    return { TERAS_API_TOKEN: 'x', JWT_SECRET: 'x'.repeat(32) };
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { MySqlDialect } =
  require('drizzle-orm/mysql-core') as typeof import('drizzle-orm/mysql-core');
const { RookerNotifyService } =
  require('./services/rooker-notify.service') as typeof import('./services/rooker-notify.service');
const { RookerSafetyService } =
  require('./services/rooker-safety.service') as typeof import('./services/rooker-safety.service');
const { RookerBlocksRepository } =
  require('./repositories/rooker-blocks.repository') as typeof import('./repositories/rooker-blocks.repository');
const { RookerNotificationRefsRepository } =
  require('./repositories/rooker-notification-refs.repository') as typeof import('./repositories/rooker-notification-refs.repository');
const { RookerService } =
  require('./rooker.service') as typeof import('./rooker.service');
const { INSTITUTION_UUIDS } =
  require('./institutions') as typeof import('./institutions');
/* eslint-enable @typescript-eslint/no-require-imports */

/** In-memory stand-ins for the two tables the writer touches. */
function world(blockRows: unknown[] = []) {
  const notifications: { id: number; userUuid: string; link: string }[] = [];
  const refs: {
    notificationId: number;
    kind: string;
    actorUuid: string;
    postId: number | null;
  }[] = [];

  const refsRepo = {
    findExisting: jest.fn(
      async (
        recipient: string,
        actor: string,
        kind: string,
        postId: number | null,
      ) => {
        const hit = refs.find((r) => {
          const n = notifications.find((x) => x.id === r.notificationId);
          return (
            n?.userUuid === recipient &&
            r.actorUuid === actor &&
            r.kind === kind &&
            r.postId === postId
          );
        });
        return hit ? hit.notificationId : null;
      },
    ),
    insert: jest.fn(async (ref: (typeof refs)[number]) => {
      refs.push(ref);
    }),
  };
  const notificationsService = {
    createNotification: jest.fn(
      async (input: { userUuid: string; link: string }) => {
        const row = {
          id: notifications.length + 1,
          userUuid: input.userUuid,
          link: input.link,
        };
        notifications.push(row);
        return row;
      },
    ),
  };
  const profiles: Record<string, { uuid: string; handle: string }> = {
    [ME]: { uuid: ME, handle: 'mimi' },
    [ACTOR]: { uuid: ACTOR, handle: 'actor' },
    [THIRD]: { uuid: THIRD, handle: 'third' },
  };
  const repo = {
    findProfileByUuid: jest.fn(async (uuid: string) => profiles[uuid] ?? null),
    findProfileByHandle: jest.fn(
      async (handle: string) =>
        Object.values(profiles).find((p) => p.handle === handle) ?? null,
    ),
  };
  // The rows the blocks table would return for the RECIPIENT's hidden-authors query.
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.from = () => chain;
  chain.where = () => Promise.resolve(blockRows);
  const safety = new RookerSafetyService(
    new RookerBlocksRepository(chain as never),
  );
  const notify = new RookerNotifyService(
    refsRepo as never,
    notificationsService as never,
    safety,
    repo as never,
  );
  return { notify, notifications, refs, repo, notificationsService };
}

describe('RookerNotifyService: one row per (recipient, actor, kind, trino)', () => {
  it('toggling a reaction off and on adds no second row', async () => {
    const w = world();
    const post = { id: 4, uuid: ME, text: 'hola' };
    await w.notify.reaction(post, ACTOR);
    await w.notify.reaction(post, ACTOR);
    await w.notify.reaction(post, ACTOR);
    expect(w.notifications).toHaveLength(1);
    expect(w.refs).toHaveLength(1);
  });

  it('a retrino and a reaction on the same trino are two rows (two kinds)', async () => {
    const w = world();
    const post = { id: 4, uuid: ME, text: 'hola' };
    await w.notify.reaction(post, ACTOR);
    await w.notify.retrino(post, ACTOR);
    expect(w.refs.map((r) => r.kind).sort()).toEqual(['reaction', 'retrino']);
  });

  it('following, unfollowing and following again notifies once', async () => {
    const w = world();
    await w.notify.follow(ME, ACTOR);
    await w.notify.follow(ME, ACTOR);
    expect(w.notifications).toHaveLength(1);
  });

  it('a failed write never fails the action that triggered it', async () => {
    const w = world();
    w.notificationsService.createNotification.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      w.notify.reaction({ id: 4, uuid: ME, text: 'hola' }, ACTOR),
    ).resolves.toBeUndefined();
    expect(w.refs).toHaveLength(0);
  });

  it('nobody notifies themselves', async () => {
    const w = world();
    await w.notify.reaction({ id: 4, uuid: ME }, ME);
    await w.notify.follow(ME, ME);
    expect(w.notifications).toHaveLength(0);
  });

  it('an institution account is never notified', async () => {
    const w = world();
    await w.notify.reaction({ id: 4, uuid: INSTITUTION_UUIDS.gobierno }, ACTOR);
    await w.notify.follow(INSTITUTION_UUIDS.liga, ACTOR);
    expect(w.notifications).toHaveLength(0);
  });
});

describe('RookerNotifyService: follow link shape (RF-75)', () => {
  it('links the profile as /smartrotom/rooker/<handle>, never /perfil/', async () => {
    const w = world();
    await w.notify.follow(ME, ACTOR);
    expect(w.notifications[0].link).toBe('/smartrotom/rooker/actor');
  });
});

describe('RookerNotifyService: mentions (RF-73)', () => {
  it('parses @handles at a word start, lowercased and unique, not emails', () => {
    const w = world();
    expect(
      w.notify.parseMentions(
        'Hola @Actor y @actor, mira @mimi! a@third.com @@x_y',
      ),
    ).toEqual(['actor', 'mimi']);
    expect(w.notify.parseMentions('(@third) @ab @a_c_d')).toEqual([
      'third',
      'a_c_d',
    ]);
    expect(w.notify.parseMentions(null)).toEqual([]);
  });

  it('notifies a mentioned player, links the trino, ignores unknown handles', async () => {
    const w = world();
    await w.notify.mentions('hola @mimi y @nadie_existe', 9, ACTOR);
    expect(w.notifications).toHaveLength(1);
    expect(w.notifications[0]).toMatchObject({
      userUuid: ME,
      link: '/smartrotom/rooker/trino/9',
    });
    expect(w.refs[0]).toMatchObject({ kind: 'mention', postId: 9 });
  });

  it('never notifies the author for mentioning themselves', async () => {
    const w = world();
    await w.notify.mentions('soy @actor', 9, ACTOR);
    expect(w.notifications).toHaveLength(0);
  });

  it('a reply that also mentions the parent author gives that player one row, the reply', async () => {
    const w = world();
    const repoForService = {
      findPost: jest.fn().mockResolvedValue({ id: 2, uuid: ME }),
      createPost: jest.fn().mockResolvedValue(10),
      insertHashtags: jest.fn(),
      hydrate: jest.fn().mockResolvedValue([{ id: 10 }]),
    };
    const service = new RookerService(
      repoForService as never,
      w.notify as never,
      {} as never,
      { assertNotBlocked: jest.fn() } as never,
      {} as never,
    );
    await service.createPost({
      uuid: ACTOR,
      text: 'gracias @mimi y @third',
      parentId: 2,
    } as never);
    const byUser = w.refs.map((r) => ({
      to: w.notifications.find((n) => n.id === r.notificationId)?.userUuid,
      kind: r.kind,
    }));
    expect(byUser).toEqual(
      expect.arrayContaining([
        { to: ME, kind: 'reply' },
        { to: THIRD, kind: 'mention' },
      ]),
    );
    expect(byUser.filter((x) => x.to === ME)).toHaveLength(1);
  });
});

describe('RookerNotifyService: blocks and mutes notify nobody (RF-73)', () => {
  // `hiddenAuthorsFor(recipient)` is fed the rows the blocks table returns for the recipient:
  // what they muted or blocked, plus who blocked them. A mute set BY the actor is not in it.
  it.each([
    [
      'the recipient muted the actor',
      [{ blocker: ME, target: ACTOR, kind: 'mute' }],
    ],
    [
      'the recipient blocked the actor',
      [{ blocker: ME, target: ACTOR, kind: 'block' }],
    ],
    [
      'the actor blocked the recipient',
      [{ blocker: ACTOR, target: ME, kind: 'block' }],
    ],
  ])('%s: no notification of any kind', async (_label, rows) => {
    const w = world(rows);
    await w.notify.reaction({ id: 4, uuid: ME }, ACTOR);
    await w.notify.retrino({ id: 4, uuid: ME }, ACTOR);
    await w.notify.reply(ME, 5, 'x', ACTOR);
    await w.notify.follow(ME, ACTOR);
    await w.notify.mentions('hola @mimi', 5, ACTOR);
    expect(w.notifications).toHaveLength(0);
  });

  it('an unrelated block does not stop the notification', async () => {
    const w = world([{ blocker: ME, target: THIRD, kind: 'block' }]);
    await w.notify.reaction({ id: 4, uuid: ME }, ACTOR);
    expect(w.notifications).toHaveLength(1);
  });
});

describe('RookerNotificationRefsRepository', () => {
  /** A drizzle chain whose awaited value is the next queued result; records `where` args. */
  const fakeDb = (queue: unknown[][]) => {
    const wheres: unknown[] = [];
    const chain: Record<string, unknown> = {};
    for (const m of [
      'select',
      'from',
      'leftJoin',
      'innerJoin',
      'groupBy',
      'orderBy',
      'limit',
      'offset',
      'update',
      'set',
      'as',
    ]) {
      chain[m] = () => chain;
    }
    chain.where = (w: unknown) => {
      wheres.push(w);
      return chain;
    };
    chain.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(queue.shift() ?? []).then(res, rej);
    return { db: chain, wheres };
  };
  const render = (cond: unknown) =>
    new MySqlDialect().sqlToQuery(cond as never);

  it('markRead is limited to the caller and to type rooker', async () => {
    const { db, wheres } = fakeDb([[]]);
    await new RookerNotificationRefsRepository(db as never).markRead(
      ME,
      [3, 4],
    );
    const q = render(wheres[0]);
    expect(q.sql).toContain('`user_uuid`');
    expect(q.sql).toContain('`type`');
    expect(q.params).toEqual(expect.arrayContaining([ME, 'rooker', 3, 4]));
  });

  it('markRead without ids still carries the type and caller conditions', async () => {
    const { db, wheres } = fakeDb([[]]);
    await new RookerNotificationRefsRepository(db as never).markRead(ME);
    const q = render(wheres[0]);
    expect(q.params).toEqual(expect.arrayContaining([ME, 'rooker']));
    expect(q.sql).not.toContain(' in (');
  });

  it('markRead with an empty id list touches nothing', async () => {
    const { db, wheres } = fakeDb([]);
    await new RookerNotificationRefsRepository(db as never).markRead(ME, []);
    expect(wheres).toHaveLength(0);
  });

  it('groups reactions per trino, keeps replies, follows and legacy rows standalone', async () => {
    const t = (n: number) => new Date(2026, 11, n);
    const actor = (uuid: string, handle: string) => ({
      actorUuid: uuid,
      username: handle,
      handle,
      displayName: null,
    });
    const reactions = [25, 24, 23, 22, 21].map((id, i) => ({
      id,
      isRead: i > 2,
      createdAt: t(10 - i),
      title: 't',
      body: 'b',
      link: null,
      kind: 'reaction',
      postId: 4,
      ...actor(`u${id}`, `p${id}`),
    }));
    const { db } = fakeDb([
      [
        {
          repId: 25,
          kind: 'reaction',
          postId: 4,
          createdAt: t(10),
          actorCount: 5,
          unreadCount: 3,
        },
        {
          repId: 30,
          kind: null,
          postId: null,
          createdAt: t(8),
          actorCount: 0,
          unreadCount: 0,
        },
        {
          repId: 11,
          kind: 'follow',
          postId: null,
          createdAt: t(7),
          actorCount: 1,
          unreadCount: 1,
        },
      ],
      [{ c: 3 }],
      [
        ...reactions,
        {
          id: 30,
          isRead: true,
          createdAt: t(8),
          title: 'Viejo',
          body: 'Cuerpo',
          link: '/smartrotom/rooker/perfil/x',
          kind: null,
          postId: null,
          actorUuid: null,
          username: null,
          handle: null,
          displayName: null,
        },
        {
          id: 11,
          isRead: false,
          createdAt: t(7),
          title: 't',
          body: 'b',
          link: null,
          kind: 'follow',
          postId: null,
          ...actor('f', 'seguidor'),
        },
      ],
    ]);
    const { items, total } = await new RookerNotificationRefsRepository(
      db as never,
    ).groupedInbox(ME, 'todas', 20, 0);

    expect(total).toBe(3);
    expect(items).toHaveLength(3);
    const [group, legacy, follow] = items;
    expect(group).toMatchObject({
      kind: 'reaction',
      postId: 4,
      actorCount: 5,
      isRead: false,
    });
    expect(group.actors.map((a) => a.handle)).toEqual(['p25', 'p24', 'p23']);
    expect(group.ids).toEqual([25, 24, 23, 22, 21]);
    expect(legacy).toMatchObject({
      kind: 'legacy',
      ids: [30],
      isRead: true,
      title: 'Viejo',
      link: '/smartrotom/rooker/perfil/x',
    });
    expect(legacy.actors).toEqual([]);
    expect(follow).toMatchObject({ kind: 'follow', ids: [11], actorCount: 1 });
    expect(follow.title).toBeNull();
  });

  it('the actor count comes from SQL, not from the capped member set (W2)', async () => {
    const t = new Date(2026, 11, 10);
    const members = [3, 2, 1].map((id) => ({
      id,
      isRead: false,
      createdAt: t,
      title: 't',
      body: 'b',
      link: null,
      kind: 'reaction',
      postId: 4,
      actorUuid: `u${id}`,
      username: `p${id}`,
      handle: `p${id}`,
      displayName: null,
    }));
    const { db } = fakeDb([
      [
        {
          repId: 3,
          kind: 'reaction',
          postId: 4,
          createdAt: t,
          actorCount: 450,
          unreadCount: 450,
        },
      ],
      [{ c: 1 }],
      members,
    ]);
    const { items } = await new RookerNotificationRefsRepository(
      db as never,
    ).groupedInbox(ME, 'todas', 20, 0);
    expect(items[0].actorCount).toBe(450);
    expect(items[0].actors).toHaveLength(3);
    expect(items[0].isRead).toBe(false);
  });

  it('a ref-less row pointing at a deleted trino or profile is left out of the inbox (S2)', async () => {
    const { db, wheres } = fakeDb([[], [{ c: 0 }]]);
    await new RookerNotificationRefsRepository(db as never).groupedInbox(
      ME,
      'todas',
      20,
      0,
    );
    const q = render(wheres[0]);
    expect(q.sql).toContain('NOT EXISTS');
    expect(q.sql).toContain('/smartrotom/rooker/trino/%');
  });
});
