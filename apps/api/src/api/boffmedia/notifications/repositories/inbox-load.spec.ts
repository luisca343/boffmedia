import { NotificationsRepository } from './notifications.repository';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
describe('parallel inbox requests', () => {
  it('isolates accounts, orders same-second rows and respects each limit', async () => {
    const rows = [
      { id: 2, userId: 7 },
      { id: 4, userId: 9 },
      { id: 3, userId: 7 },
    ].map((r) => ({ ...r, createdAt: 123, readAt: r.id === 2 ? 456 : null }));
    const db = { execute: jest.fn().mockResolvedValue([rows]) };
    const repo = new NotificationsRepository(db as never);
    const results = await Promise.all([
      repo.findByUser(7, 1),
      repo.findByUser(9, 2),
      repo.findByUser(7, 2),
      repo.findByUser(11, 10),
    ]);
    expect(results.map((list) => list.map((n) => n.id))).toEqual([
      [3],
      [4],
      [3, 2],
      [],
    ]);
    expect(results[0][0].createdAt).toEqual(new Date(123000).toISOString());
    expect(results[0][0].readAt).toBeNull();
    expect(results[2][1].readAt).toEqual(new Date(456000).toISOString());
    expect(db.execute).toHaveBeenCalledTimes(1);
    const { params, sql } = new MySqlDialect().sqlToQuery(
      db.execute.mock.calls[0][0],
    );
    expect(params).toEqual([7, 2, 9, 2, 11, 10]);
    expect(sql.match(/order by created_at desc, id desc limit/g)).toHaveLength(
      3,
    );
  });
  it('sorts by newest timestamp before ID and never leaks internal columns', async () => {
    const db = {
      execute: jest.fn().mockResolvedValue([
        [
          {
            id: 20,
            userId: 2,
            createdAt: 100,
            readAt: 0,
            dedupeKey: 'private',
          },
          { id: 10, userId: 2, createdAt: 200, readAt: null },
        ],
      ]),
    };
    const rows = await new NotificationsRepository(db as never).findByUser(
      2,
      50,
    );
    expect(rows.map((r) => r.id)).toEqual([10, 20]);
    expect(rows[1].readAt).toBe('1970-01-01T00:00:00.000Z');
    expect(rows[1]).not.toHaveProperty('dedupeKey');
  });
  it('coalesces overlapping waves without delaying isolated reads', async () => {
    jest.useFakeTimers();
    try {
      const db = { execute: jest.fn().mockResolvedValue([[]]) };
      const repo = new NotificationsRepository(db as never);
      const one = repo.findByUser(1, 50);
      jest.advanceTimersByTime(10);
      expect(db.execute).toHaveBeenCalledTimes(1);
      await one;
      const wave = Array.from({ length: 8 }, (_, i) =>
        repo.findByUser(i + 1, 50),
      );
      jest.advanceTimersByTime(15);
      expect(db.execute).toHaveBeenCalledTimes(1);
      wave.push(repo.findByUser(9, 50));
      jest.advanceTimersByTime(10);
      expect(db.execute).toHaveBeenCalledTimes(2);
      await Promise.all(wave);
    } finally {
      jest.useRealTimers();
    }
  });
  it('bounds concurrent SQL reads without blocking the unread counter', async () => {
    let release!: () => void;
    const slow = new Promise<void>((r) => {
      release = r;
    });
    const db = {
      execute: jest.fn(async () => {
        await slow;
        return [[]];
      }),
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockResolvedValue([]),
    };
    const repo = new NotificationsRepository(db as never);
    const pending = Array.from({ length: 640 }, (_, i) =>
      repo.findByUser(i + 1, 50),
    );
    await expect(repo.countUnread(1)).resolves.toBe(0);
    expect(db.execute).toHaveBeenCalledTimes(4);
    release();
    await Promise.all(pending);
    expect(db.execute).toHaveBeenCalledTimes(5);
  });
  it('rejects failed reads and queries fresh data on the next request', async () => {
    const db = {
      execute: jest
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce([
          [{ id: 1, userId: 2, createdAt: 100, readAt: null }],
        ])
        .mockResolvedValueOnce([[]]),
    };
    const repo = new NotificationsRepository(db as never);
    await expect(repo.findByUser(2, 50)).rejects.toThrow('offline');
    expect(await repo.findByUser(2, 50)).toHaveLength(1);
    expect(await repo.findByUser(2, 50)).toEqual([]);
  });
  it('returns zero for absent recipients and rereads after a mutation', async () => {
    const db = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest
        .fn()
        .mockResolvedValueOnce([{ id: 4, count: '8' }])
        .mockResolvedValueOnce([]),
    };
    const repo = new NotificationsRepository(db as never);
    expect(
      await Promise.all([
        repo.countUnread(3),
        repo.countUnread(4),
        repo.countUnread(4),
      ]),
    ).toEqual([0, 8, 8]);
    expect(await repo.countUnread(4)).toBe(0);
  });
});
