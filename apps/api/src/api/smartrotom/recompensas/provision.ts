import { sql } from 'drizzle-orm';
import { initial, type DB } from './ledger';

type App = {
  id: number;
  name: string;
  url: string | null;
  clave: string | null;
  active: number;
};
const required = [...initial, 'pc'];
const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

// Only unambiguous catalogue entries can acquire a key. Never infer identity from a numeric ID.
export function identify(apps: App[]) {
  const assignments = new Map<number, string>();
  for (const key of required) {
    const existing = apps.filter((a) => a.clave === key);
    const candidates = existing.length
      ? existing
      : apps.filter(
          (a) => !a.clave && [a.name, a.url ?? ''].some((s) => slug(s) === key),
        );
    const [app] = candidates;
    if (candidates.length !== 1 || !app.active || assignments.has(app.id))
      throw Error('Missing, inactive or ambiguous app: ' + key);
    assignments.set(app.id, key);
  }
  return assignments;
}

// Only when explicitly enabled, after schema migration and before serving requests.
// A second start must not restore removed icons or change the provenance of a grant.
export async function provision(db: DB) {
  await db.transaction(async (tx) => {
    const [rows] = await tx.execute(
      sql`SELECT id,name,url,clave,active FROM rotom_apps ORDER BY id FOR UPDATE`,
    );
    const apps = rows as unknown as App[];
    for (const [id, key] of identify(apps)) {
      if (!apps.find((a) => a.id === id)?.clave)
        await tx.execute(
          sql`UPDATE rotom_apps SET clave=${key} WHERE id=${id} AND clave IS NULL`,
        );
    }
    await tx.execute(sql`INSERT INTO rotom_user_app_unlocks (uuid,app_id,origen)
    SELECT d.uuid,d.app_id,'previa' FROM rotom_user_apps d
    LEFT JOIN rotom_user_app_unlocks u ON d.uuid=u.uuid AND d.app_id=u.app_id
    WHERE u.app_id IS NULL`);
  });
}
