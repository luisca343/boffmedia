import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { rotomDocuments } from '@/_db/schema/SmartRotomDocuments';
import { DocumentsRepository } from './documents.repository';

// A turn or link change is not an edit: rotom_documents.updated_at is ON UPDATE
// CURRENT_TIMESTAMP, so each of those UPDATEs must set it to itself.
describe('DocumentsRepository non-content updates keep updated_at', () => {
  const dialect = new MySqlDialect();

  const capture = () => {
    const sets: Record<string, unknown>[] = [];
    const db = {
      update: () => ({
        set: (values: Record<string, unknown>) => {
          sets.push(values);
          return { where: async () => [{ affectedRows: 1 }] };
        },
      }),
    };
    return { sets, repo: new DocumentsRepository(db as never) };
  };

  const selfSql = (value: unknown): string =>
    dialect.sqlToQuery(value as never).sql;

  const expectPinned = (values: Record<string, unknown>) => {
    expect(values).toHaveProperty('updatedAt');
    expect(selfSql(values.updatedAt)).toBe(
      `\`rotom_documents\`.\`${rotomDocuments.updatedAt.name}\``,
    );
  };

  it('takeTurn pins updatedAt', async () => {
    const { sets, repo } = capture();
    await repo.takeTurn(1, 'u', new Date(), new Date());
    expectPinned(sets[0]);
  });

  it('releaseTurn pins updatedAt', async () => {
    const { sets, repo } = capture();
    await repo.releaseTurn(1, 'u');
    expectPinned(sets[0]);
  });

  it('setPublicToken pins updatedAt', async () => {
    const { sets, repo } = capture();
    await repo.setPublicToken(1, 'tok');
    expectPinned(sets[0]);
  });
});
