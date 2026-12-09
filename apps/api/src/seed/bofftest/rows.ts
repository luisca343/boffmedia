import { type SQL, sql } from 'drizzle-orm';
import type {
  AnyMySqlColumn,
  MySqlInsertValue,
  MySqlTable,
} from 'drizzle-orm/mysql-core';
import type { MySql2Database } from 'drizzle-orm/mysql2';

export type SeedTransaction = Parameters<
  Parameters<MySql2Database['transaction']>[0]
>[0];

export async function insertId<T extends MySqlTable>(
  tx: SeedTransaction,
  table: T,
  values: MySqlInsertValue<T>,
): Promise<number> {
  const [result] = await tx.insert(table).values(values);
  return result.insertId;
}

export async function ensureId<T extends MySqlTable & { id: AnyMySqlColumn }>(
  tx: SeedTransaction,
  table: T,
  where: SQL,
  values: MySqlInsertValue<T>,
): Promise<number> {
  const [row] = await tx
    .select({ id: sql<number>`${table.id}` })
    .from(table as MySqlTable)
    .where(where)
    .orderBy(table.id)
    .limit(1);
  return row?.id ?? insertId(tx, table, values);
}
