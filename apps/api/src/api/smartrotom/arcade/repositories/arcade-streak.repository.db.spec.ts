import { eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomArcadeStreaks, rotomUsers } from '@/_db/schema/SmartRotom';
import { ArcadeStreakRepository } from './arcade-streak.repository';

const U1 = '00000000-0000-4000-8000-0000000a0001';
const U2 = '00000000-0000-4000-8000-0000000a0002';
const U3 = '00000000-0000-4000-8000-0000000a0003';
const UUIDS = [U1, U2, U3];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describeIntegration('ArcadeStreakRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: ArcadeStreakRepository;

  const rowOf = async (uuid: string) => {
    const [row] = await db
      .select()
      .from(rotomArcadeStreaks)
      .where(eq(rotomArcadeStreaks.uuid, uuid));
    return row;
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new ArcadeStreakRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `arcade-fx-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'arcade-fx' } });
  });

  beforeEach(async () => {
    await db
      .delete(rotomArcadeStreaks)
      .where(inArray(rotomArcadeStreaks.uuid, UUIDS));
  });

  afterAll(async () => {
    await db
      .delete(rotomArcadeStreaks)
      .where(inArray(rotomArcadeStreaks.uuid, UUIDS));
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('inserts a fresh row for a new uuid under strict mode, with the default timestamp', async () => {
    const { insertId } = await repository.createUserStreak({
      uuid: U1,
    } as never);
    const row = await rowOf(U1);
    expect(insertId).toBe(row.id);
    expect(row.streak).toBe(0);
    expect(row.totalClaims).toBe(0);
    expect(row.lastClaimed).toBeInstanceOf(Date);
  });

  it('two concurrent createUserStreak calls leave one row and no error', async () => {
    const results = await Promise.all([
      repository.createUserStreak({ uuid: U1 } as never),
      repository.createUserStreak({ uuid: U1 } as never),
    ]);
    const rows = await db
      .select()
      .from(rotomArcadeStreaks)
      .where(eq(rotomArcadeStreaks.uuid, U1));
    expect(rows).toHaveLength(1);
    expect(results.map((r) => r.insertId)).toEqual([rows[0].id, rows[0].id]);
  });

  it('rolls the increment back when the work throws', async () => {
    await repository.createUserStreak({ uuid: U1 } as never);

    await expect(
      repository.withLockedStreak(U1, async (tx) => {
        await repository.incrementStreakInTx(tx, U1);
        throw new Error('grant failed');
      }),
    ).rejects.toThrow('grant failed');

    const row = await rowOf(U1);
    expect(row.streak).toBe(0);
    expect(row.totalClaims).toBe(0);
  });

  it('commits the increment and hands the new row to the work', async () => {
    await repository.createUserStreak({ uuid: U1 } as never);

    const result = await repository.withLockedStreak(U1, async (tx, row) => {
      expect(row.streak).toBe(0);
      return repository.incrementStreakInTx(tx, U1);
    });

    expect(result.streak).toBe(1);
    expect(result.totalClaims).toBe(1);
    expect((await rowOf(U1)).streak).toBe(1);
  });

  it('serializes two concurrent locked claims for the same uuid', async () => {
    await repository.createUserStreak({ uuid: U1 } as never);
    const events: string[] = [];
    const claim = (name: string) =>
      repository.withLockedStreak(U1, async (tx) => {
        events.push(`${name}:start`);
        await sleep(150);
        const row = await repository.incrementStreakInTx(tx, U1);
        events.push(`${name}:end`);
        return row.streak;
      });

    const streaks = await Promise.all([claim('a'), claim('b')]);

    expect(streaks.sort()).toEqual([1, 2]);
    // The second transaction only starts its work once the first has finished.
    expect(events[0].endsWith(':start')).toBe(true);
    expect(events[1].endsWith(':end')).toBe(true);
    expect(events[0].split(':')[0]).toBe(events[1].split(':')[0]);
  });

  it('does not move last_claimed on a reset or a banner update', async () => {
    await repository.createUserStreak({ uuid: U2 } as never);
    const fixed = new Date('2026-01-10T12:00:00Z');
    await db
      .update(rotomArcadeStreaks)
      .set({ lastClaimed: fixed, streak: 3, totalClaims: 3 })
      .where(eq(rotomArcadeStreaks.uuid, U2));

    await repository.resetStreak(U2);
    expect((await rowOf(U2)).lastClaimed.getTime()).toBe(fixed.getTime());
    expect((await rowOf(U2)).streak).toBe(0);

    await repository.updateUserStreak(U2, { lastBanner: 'Banner nuevo' });
    const row = await rowOf(U2);
    expect(row.lastClaimed.getTime()).toBe(fixed.getTime());
    expect(row.lastBanner).toBe('Banner nuevo');

    await repository.update(row.id, { totalClaims: 9 } as never);
    expect((await rowOf(U2)).lastClaimed.getTime()).toBe(fixed.getTime());
  });
});
