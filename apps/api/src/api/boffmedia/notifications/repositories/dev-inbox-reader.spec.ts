import { sql } from 'drizzle-orm';
import { DevInboxReader, inboxAlias } from './dev-inbox-reader';

describe('isolated dev inbox', () => {
  const env = {
    NODE_ENV: 'development',
    DEV_API_DIR: 'api',
    DB_NAME: 'bofftest',
    DB_HOST: '127.0.0.1',
    DEV_DB_SSH_HOST: 'db-dev',
  };
  it('only accepts local dev aliases for bofftest', () => {
    expect(inboxAlias(env)).toBe('db-dev');
    for (const change of [
      { NODE_ENV: 'production' },
      { DB_NAME: 'live' },
      { DB_HOST: 'remote' },
      { DEV_API_DIR: '' },
      { DEV_DB_SSH_HOST: '-F' },
      { DEV_DB_SSH_HOST: 'db bad' },
    ]) {
      expect(inboxAlias({ ...env, ...change })).toBeUndefined();
    }
  });
  it('falls back once on transport loss and closes the dedicated pool', async () => {
    const primary = { execute: jest.fn().mockResolvedValue([[]]) };
    const reader = new DevInboxReader(primary as never);
    const end = jest.fn().mockResolvedValue(undefined);
    const execute = jest.fn().mockRejectedValue({ cause: { fatal: true } });
    Object.assign(reader, { pool: { end }, reader: { execute } });
    await reader.read(sql`select 1`);
    await reader.read(sql`select 2`);
    await reader.onModuleDestroy();
    expect(primary.execute).toHaveBeenCalledTimes(2);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);
  });
  it('does not retry a query failure', async () => {
    const primary = { execute: jest.fn() };
    const reader = new DevInboxReader(primary as never);
    Object.assign(reader, {
      reader: { execute: jest.fn().mockRejectedValue(new Error('syntax')) },
    });
    await expect(reader.read(sql`select 1`)).rejects.toThrow('syntax');
    expect(primary.execute).not.toHaveBeenCalled();
  });
});
