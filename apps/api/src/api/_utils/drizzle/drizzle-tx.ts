import type { MySql2Database } from 'drizzle-orm/mysql2';

/**
 * The transaction handle drizzle passes to `db.transaction(async (tx) => …)`.
 * Same shape the caja repository types its helpers with; lives here so a
 * repository can hand its open transaction to a collaborator.
 */
export type DrizzleTx = Parameters<
  Parameters<MySql2Database['transaction']>[0]
>[0];
