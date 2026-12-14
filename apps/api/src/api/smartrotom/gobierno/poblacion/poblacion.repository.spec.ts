import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { INSTITUTION_UUIDS } from '../../rooker/institutions';
import { PoblacionRepository } from './poblacion.repository';

// The census never lists the two Rooker institution accounts. Asserted on the SQL the
// repository builds (no database): the WHERE of list and search always carries the exclusion.
describe('PoblacionRepository institution accounts', () => {
  const dialect = new MySqlDialect();
  const repo = new PoblacionRepository({} as any);

  function whereOf(filters: Parameters<PoblacionRepository['userWhere']>[0]) {
    const clause = repo.userWhere(filters);
    expect(clause).toBeDefined();
    return dialect.sqlToQuery(clause!);
  }

  it('excludes both institution uuids from a plain list', () => {
    const { sql, params } = whereOf({});
    expect(sql).toMatch(/not in/i);
    expect(params).toEqual(
      expect.arrayContaining(Object.values(INSTITUTION_UUIDS)),
    );
  });

  it('keeps the exclusion when searching by name', () => {
    const { sql, params } = whereOf({ search: 'gobierno' });
    expect(sql).toMatch(/not in/i);
    expect(sql).toMatch(/like/i);
    expect(params).toEqual(
      expect.arrayContaining(Object.values(INSTITUTION_UUIDS)),
    );
  });

  it('keeps the exclusion with the officers-only and online filters', () => {
    const { sql, params } = whereOf({
      uuidIn: ['aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa'],
      onlineSince: new Date(0),
    });
    expect(sql).toMatch(/not in/i);
    expect(params).toEqual(
      expect.arrayContaining(Object.values(INSTITUTION_UUIDS)),
    );
  });
});
