import { NotificationsRepository } from './notifications.repository';

describe('Tournament notification batches', () => {
  function fixture(muted: number[]) {
    const db: any = {
      select: () => db,
      from: () => db,
      where: jest.fn().mockResolvedValue(muted.map((id) => ({ id }))),
      insert: jest.fn(() => db),
      values: jest.fn(() => db),
      onDuplicateKeyUpdate: jest.fn(),
    };
    return { db, repo: new NotificationsRepository(db) };
  }

  it('respects muted recipients and never resets readAt on retry', async () => {
    const { db, repo } = fixture([2]);
    const rows = [1, 2, 3].map((userId) => ({
      userId,
      title: 'Round',
      type: 'tournament' as const,
      dedupeKey: 'job-' + userId,
    }));
    await repo.insertTournamentNotices(rows);
    expect(db.values).toHaveBeenCalledWith([rows[0], rows[2]]);
    expect(db.onDuplicateKeyUpdate.mock.calls[0][0].set).not.toHaveProperty(
      'readAt',
    );
  });

  it('does not insert an empty batch if every player opted out', async () => {
    const { db, repo } = fixture([1]);
    await repo.insertTournamentNotices([
      { userId: 1, type: 'tournament', title: 'Round' },
    ]);
    expect(db.insert).not.toHaveBeenCalled();
  });
});
