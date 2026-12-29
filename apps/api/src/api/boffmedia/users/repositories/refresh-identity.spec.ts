import { BoffMediaUsersRepository } from './users.repository';

it('batches fresh refresh identities without mixing roles, integrations or missing users', async () => {
  const row = (id: number, role: string | null) => ({
    boffmedia_users: { id },
    rotom_users: id === 2 ? { username: 'linked' } : null,
    role,
  });
  const db = {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    where: jest
      .fn()
      .mockResolvedValueOnce([
        row(2, 'BOFF_ADMIN'),
        row(1, null),
        row(2, 'BOFF_ADMIN_CONTENT'),
      ])
      .mockResolvedValueOnce([row(2, null)]),
  };
  const repo = new BoffMediaUsersRepository({} as never, db as never);
  const results = await Promise.all(
    [2, 3, 1, 2].map((id) => repo.refreshIdentity(id)),
  );
  expect(db.select).toHaveBeenCalledTimes(1);
  expect(results[0]).toMatchObject({
    roles: ['BOFF_ADMIN', 'BOFF_ADMIN_CONTENT'],
    rotom_users: { username: 'linked' },
  });
  expect(results[1]).toBeNull();
  expect(results[2]).toMatchObject({ roles: [], rotom_users: null });
  expect(results[3]).toEqual(results[0]);
  expect((await repo.refreshIdentity(2))?.roles).toEqual([]);
  expect(db.select).toHaveBeenCalledTimes(2);
  expect(() => repo.refreshIdentity(-1)).toThrow();
});
