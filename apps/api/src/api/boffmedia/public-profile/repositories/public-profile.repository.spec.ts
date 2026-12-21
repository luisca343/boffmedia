import { Logger } from '@nestjs/common';
import { SQL } from 'drizzle-orm';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { PublicProfileRepository } from './public-profile.repository';

describe('PublicProfileRepository identity', () => {
  const identity = { id: 42, name: 'ash', bio: 'Hello' };
  const identityWhere = jest.fn();
  const moderationLimit = jest.fn();
  const moderationWhere = jest.fn((_condition: SQL) => ({
    limit: moderationLimit,
  }));
  const select = jest.fn();
  const repo = new PublicProfileRepository({
    select,
  } as unknown as MySql2Database<Record<string, never>>);

  beforeEach(() => {
    jest.resetAllMocks();
    identityWhere.mockResolvedValue([identity]);
    moderationWhere.mockReturnValue({ limit: moderationLimit });
    select
      .mockReturnValueOnce({ from: () => ({ where: identityWhere }) })
      .mockReturnValueOnce({ from: () => ({ where: moderationWhere }) });
  });

  it('looks up moderation using the exact string id and returns visible bios', async () => {
    moderationLimit.mockResolvedValue([]);
    await expect(repo.findPublicIdentityByHandle('ash')).resolves.toEqual({
      ...identity,
      bioHidden: 0,
    });
    const query = new MySqlDialect().sqlToQuery(
      moderationWhere.mock.calls[0][0],
    );
    expect(query.params).toEqual(['user_profile', '42']);
    expect(query.sql).toContain('is not null');
  });

  it('marks a moderated bio as hidden', async () => {
    moderationLimit.mockResolvedValue([{ id: 9 }]);
    await expect(repo.findPublicIdentityByHandle('ash')).resolves.toEqual({
      ...identity,
      bioHidden: 1,
    });
  });

  it('withholds the bio but preserves identity when moderation is unavailable', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    try {
      moderationLimit.mockRejectedValue(new Error('ledger unavailable'));
      await expect(repo.findPublicIdentityByHandle('ash')).resolves.toEqual({
        ...identity,
        bio: null,
        bioHidden: 1,
      });
      expect(log).toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it('does not query moderation for missing users', async () => {
    identityWhere.mockResolvedValue([]);
    await expect(
      repo.findPublicIdentityByHandle('missing'),
    ).resolves.toBeNull();
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('does not turn identity database failures into a missing profile', async () => {
    identityWhere.mockRejectedValue(new Error('identity unavailable'));
    await expect(repo.findPublicIdentityByHandle('ash')).rejects.toThrow(
      'identity unavailable',
    );
  });
});
