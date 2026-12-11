import { MySqlDialect } from 'drizzle-orm/mysql-core';
import type { SQL } from 'drizzle-orm';
import type { Logger } from 'nestjs-pino';
import { AccountType } from '../enums/account-type.enum';
import { StarbankAccountRepository } from './starbank-account.repository';

describe('StarbankAccountRepository.findUserMainAccount', () => {
  const buildRepository = (rows: unknown[]) => {
    const captured: { where?: SQL } = {};
    const chain: Record<string, jest.Mock> = {};
    chain.select = jest.fn(() => chain);
    chain.from = jest.fn(() => chain);
    chain.innerJoin = jest.fn(() => chain);
    chain.where = jest.fn((condition: SQL) => {
      captured.where = condition;
      return chain;
    });
    chain.execute = jest.fn().mockResolvedValue(rows);
    const logger = { error: jest.fn() } as unknown as Logger;
    const repository = new StarbankAccountRepository(logger, chain as never);
    return { repository, captured };
  };

  it('restricts the lookup to the player MAIN account, not any linked account', async () => {
    const { repository, captured } = buildRepository([{ id: 7, balance: 50 }]);

    await expect(repository.findUserMainAccount('uuid-1')).resolves.toEqual({
      id: 7,
      balance: 50,
    });

    const { sql, params } = new MySqlDialect().sqlToQuery(captured.where!);
    expect(sql).toContain('`type`');
    expect(params).toEqual(['uuid-1', AccountType.MAIN]);
  });

  it('returns null when the player has no MAIN account', async () => {
    const { repository } = buildRepository([]);
    await expect(repository.findUserMainAccount('uuid-2')).resolves.toBeNull();
  });
});

describe('StarbankAccountRepository.searchRecipients', () => {
  const buildRepository = (rows: unknown[]) => {
    const captured: { where?: SQL; limit?: number } = {};
    const chain: Record<string, jest.Mock> = {};
    chain.select = jest.fn(() => chain);
    chain.from = jest.fn(() => chain);
    chain.innerJoin = jest.fn(() => chain);
    chain.where = jest.fn((condition: SQL) => {
      captured.where = condition;
      return chain;
    });
    chain.orderBy = jest.fn(() => chain);
    chain.limit = jest.fn((n: number) => {
      captured.limit = n;
      return chain;
    });
    chain.execute = jest.fn().mockResolvedValue(rows);
    const logger = { error: jest.fn() } as unknown as Logger;
    const repository = new StarbankAccountRepository(logger, chain as never);
    return { repository, captured };
  };

  it('matches MAIN accounts by escaped name prefix, never the caller, capped by the limit', async () => {
    const { repository, captured } = buildRepository([]);

    await repository.searchRecipients('50%_a\\b', 'caller-uuid', 10);

    const { params } = new MySqlDialect().sqlToQuery(captured.where!);
    // `%`, `_` and the escape character are neutralised; only the trailing `%` is a wildcard.
    expect(params).toEqual([
      AccountType.MAIN,
      'caller-uuid',
      '50\\%\\_a\\\\b%',
    ]);
    expect(captured.limit).toBe(10);
  });
});
