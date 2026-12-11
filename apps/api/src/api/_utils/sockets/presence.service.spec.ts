import { PresenceService } from './presence.service';

/** A repository stub recording the last-seen writes. */
const makeDb = (result: Promise<unknown> = Promise.resolve()) => {
  const touchLastSeen = jest.fn().mockReturnValue(result);
  return { db: { touchLastSeen } as never, touchLastSeen };
};

describe('PresenceService', () => {
  it('tracks online and in-game players and forgets them on setOffline', () => {
    const { db } = makeDb();
    const presence = new PresenceService(db);

    presence.setOnline('uuid-1', false);
    presence.setOnline('uuid-2', true);
    expect(presence.get('uuid-1')).toBe('online');
    expect(presence.get('uuid-2')).toBe('ingame');
    expect(presence.isOnline('uuid-1')).toBe(true);

    presence.setOffline('uuid-1');
    expect(presence.get('uuid-1')).toBe('offline');
    expect(presence.isOnline('uuid-1')).toBe(false);
  });

  it('stamps last_seen_at once when a player goes offline', async () => {
    const { db, touchLastSeen } = makeDb();
    const presence = new PresenceService(db);
    const before = Date.now();

    presence.setOffline('uuid-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(touchLastSeen).toHaveBeenCalledTimes(1);
    const [uuid, lastSeenAt] = touchLastSeen.mock.calls[0] as [string, Date];
    expect(uuid).toBe('uuid-1');
    expect(lastSeenAt).toBeInstanceOf(Date);
    expect(lastSeenAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('logs and swallows a failed stamp instead of throwing from setOffline', async () => {
    const { db, touchLastSeen } = makeDb(Promise.reject(new Error('db down')));
    const presence = new PresenceService(db);
    const warn = jest
      .spyOn(
        (presence as never as { logger: { warn: () => void } }).logger,
        'warn',
      )
      .mockImplementation(() => undefined);

    expect(() => presence.setOffline('uuid-1')).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));

    expect(touchLastSeen).toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('db down'));
    expect(presence.isOnline('uuid-1')).toBe(false);
  });
});
