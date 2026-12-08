import { eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import {
  rotomNewsIssues,
  rotomNewsIssueVotes,
} from '@/_db/schema/SmartRotomDocuments';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { FurretRepository } from './furret.repository';

// Issue numbers far from real data; the suite deletes what it creates.
const ISSUES = [9001, 9002];
const U1 = '00000000-0000-4000-8000-0000000f0001';
const U2 = '00000000-0000-4000-8000-0000000f0002';

describeIntegration('FurretRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repo: FurretRepository;

  const clean = async () => {
    await db
      .delete(rotomNewsIssueVotes)
      .where(inArray(rotomNewsIssueVotes.issue, ISSUES));
    await db
      .delete(rotomNewsIssues)
      .where(inArray(rotomNewsIssues.issue, ISSUES));
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repo = new FurretRepository(db as never);
    await db
      .insert(rotomUsers)
      .values([
        { uuid: U1, username: 'furret-fx-1' },
        { uuid: U2, username: 'furret-fx-2' },
      ])
      .onDuplicateKeyUpdate({ set: { username: 'furret-fx' } });
  });

  beforeEach(clean);

  afterAll(async () => {
    await clean();
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, [U1, U2]));
    await teardownIntegration();
  });

  it('withIssueLock(create) inserts the row and hands it to the callback', async () => {
    const row = await repo.withIssueLock(
      ISSUES[0],
      { create: true },
      async (r) => r,
    );
    expect(row).toMatchObject({ issue: ISSUES[0], pollOpen: false });
    expect(await repo.findIssue(ISSUES[0])).not.toBeNull();
  });

  it('without create and no row the callback gets null and nothing is inserted', async () => {
    const row = await repo.withIssueLock(
      ISSUES[1],
      { create: false },
      async (r) => r,
    );
    expect(row).toBeNull();
    expect(await repo.findIssue(ISSUES[1])).toBeNull();
  });

  it('a throwing callback rolls back the row created for the lock', async () => {
    await expect(
      repo.withIssueLock(ISSUES[0], { create: true }, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await repo.findIssue(ISSUES[0])).toBeNull();
  });

  it('upsertIssue stores question, options json, close time and toggle', async () => {
    const closes = new Date('2030-01-02T22:59:59Z');
    await repo.withIssueLock(ISSUES[0], { create: true }, (_r, ops) =>
      ops.upsertIssue({
        pollQuestion: 'Which one?',
        pollOptions: ['A', 'B'],
        pollClosesAt: closes,
        pollOpen: true,
      }),
    );
    expect(await repo.findIssue(ISSUES[0])).toMatchObject({
      pollQuestion: 'Which one?',
      pollOptions: ['A', 'B'],
      pollOpen: true,
    });
    expect((await repo.findIssue(ISSUES[0]))?.pollClosesAt?.getTime()).toBe(
      closes.getTime(),
    );
  });

  it('a second vote replaces the first: one row per (issue, player)', async () => {
    await repo.withIssueLock(ISSUES[0], { create: true }, async () => 0);
    await repo.withIssueLock(ISSUES[0], { create: false }, (_r, ops) =>
      ops.upsertVote(U1, 0),
    );
    await repo.withIssueLock(ISSUES[0], { create: false }, (_r, ops) =>
      ops.upsertVote(U1, 1),
    );
    await repo.withIssueLock(ISSUES[0], { create: false }, (_r, ops) =>
      ops.upsertVote(U2, 1),
    );

    expect(await repo.findVote(ISSUES[0], U1)).toBe(1);
    expect(await repo.countVotesByOption(ISSUES[0])).toEqual([
      { option: 1, votes: 2 },
    ]);
    expect(
      await repo.withIssueLock(ISSUES[0], { create: false }, (_r, ops) =>
        ops.countVotes(),
      ),
    ).toBe(2);
  });

  it('the composite primary key rejects a duplicate raw insert', async () => {
    await repo.withIssueLock(ISSUES[0], { create: true }, async () => 0);
    await db
      .insert(rotomNewsIssueVotes)
      .values({ issue: ISSUES[0], userUuid: U1, option: 0 });
    await expect(
      db
        .insert(rotomNewsIssueVotes)
        .values({ issue: ISSUES[0], userUuid: U1, option: 1 }),
    ).rejects.toThrow();
  });

  it('a vote needs an existing issue row (FK) and goes with it (cascade)', async () => {
    await expect(
      db
        .insert(rotomNewsIssueVotes)
        .values({ issue: ISSUES[1], userUuid: U1, option: 0 }),
    ).rejects.toThrow();

    await repo.withIssueLock(ISSUES[0], { create: true }, (_r, ops) =>
      ops.upsertVote(U1, 0),
    );
    await db
      .delete(rotomNewsIssues)
      .where(eq(rotomNewsIssues.issue, ISSUES[0]));
    expect(await repo.findVote(ISSUES[0], U1)).toBeNull();
  });
});
