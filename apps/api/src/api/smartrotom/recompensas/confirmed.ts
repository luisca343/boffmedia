import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DB } from './ledger';
import { RESERVATION_TTL_MINUTES } from '../caja/repositories/caja.repository';

export function parcelKey(server: string, key: string, prize: string) {
  return createHash('sha256')
    .update(JSON.stringify([server, key, prize]))
    .digest('hex');
}

const common = {
  clave: z.string().regex(/^[a-z0-9_-]{1,60}$/),
  nombre: z.string().trim().min(1).max(64),
};
const snapshot = z.discriminatedUnion('tipo', [
  z.object({ ...common, tipo: z.literal('titulo') }),
  z.object({
    ...common,
    tipo: z.literal('objeto'),
    cantidad: z.number().int().positive().max(64),
    item: z.string(),
  }),
  z.object({
    ...common,
    tipo: z.literal('dinero'),
    cantidad: z.number().int().positive(),
  }),
]);
type Row = {
  clave: string;
  premio: string;
  estado: string;
  regla: string;
  fecha: number;
  uuid: string;
  servidor: string;
};
type Parcel = {
  id: number;
  item_data: string;
  item_id: string;
  amount: number;
  used: number;
  ocupado: number;
  recogido: number | null;
};
function project(row: Row, parcels: Map<string, Parcel | null>) {
  const review = { tipo: 'revision' as const };
  if (
    row.estado !== 'concedido' &&
    !(row.premio.startsWith('titulo:') && row.estado === 'ya_tenido')
  )
    return review;
  try {
    const p = snapshot.parse(JSON.parse(row.regla).otorgado);
    if (row.premio !== p.tipo + ':' + p.clave) return review;
    if (p.tipo === 'titulo')
      return {
        tipo: p.tipo,
        nombre: p.nombre,
        previo: row.estado === 'ya_tenido',
      };
    if (p.tipo === 'dinero') return { tipo: p.tipo, cantidad: p.cantidad };
    const parcel = parcels.get(parcelKey(row.servidor, row.clave, row.premio));
    if (
      !parcel ||
      parcel.item_id !== p.item ||
      parcel.amount !== p.cantidad ||
      !Number.isSafeInteger(parcel.id) ||
      parcel.id < 1
    )
      return review;
    const base = { tipo: p.tipo, nombre: p.nombre, cantidad: p.cantidad };
    if (parcel.used === parcel.amount && parcel.recogido)
      return { ...base, estado: 'recogido' as const, fecha: parcel.recogido };
    if (parcel.used !== 0 || parcel.recogido) return review;
    if (parcel.ocupado) return { ...base, estado: 'entregando' as const };
    return { ...base, estado: 'pendiente' as const, id: parcel.id };
  } catch {
    return review;
  }
}

export async function confirmedExtras(
  db: Pick<DB, 'execute'>,
  server: string,
  user: string,
  refs?: string[],
) {
  if (!user || !server || refs?.length === 0) return [];
  const page = refs
    ? sql`AND SHA2(CONCAT(servidor, ':', clave), 256) IN (${sql.join(
        refs.map((ref) => sql`${ref}`),
        sql`,`,
      )})`
    : sql``;
  const [results] = await db.execute(sql`
    SELECT servidor,uuid,clave,premio,estado,regla,UNIX_TIMESTAMP(created_at)*1000 AS fecha
    FROM reward_deliveries WHERE servidor=${server} AND uuid=${user} AND premio NOT LIKE 'app:%' ${page}
    ORDER BY created_at DESC,clave,posicion`);
  const rows = (results as unknown as Row[]).filter(
    (r) => r.uuid === user && r.servidor === server,
  );
  const parcels = new Map<string, Parcel | null>();
  if (rows.some((r) => r.premio.startsWith('objeto:'))) {
    const [items] = await db.execute(sql`
      SELECT id,item_data,item_id,amount,used,UNIX_TIMESTAMP(delivered_at)*1000 AS recogido,
        (reservation_id IS NOT NULL AND reserved_at >= NOW() - INTERVAL ${sql.raw(String(RESERVATION_TTL_MINUTES))} MINUTE) AS ocupado
      FROM rotom_inventory WHERE uuid=${user} AND source_type='misiones' AND item_type='item'`);
    for (const p of items as unknown as Parcel[])
      parcels.set(p.item_data, parcels.has(p.item_data) ? null : p);
  }
  const groups = new Map<
    string,
    { ref: string; fecha: number; lineas: ReturnType<typeof project>[] }
  >();
  for (const row of rows) {
    const ref = createHash('sha256')
      .update(server + ':' + row.clave)
      .digest('hex');
    const group = groups.get(ref) ?? {
      ref,
      fecha: Number(row.fecha),
      lineas: [] as ReturnType<typeof project>[],
    };
    const line = project(row, parcels);
    if (
      line.tipo !== 'revision' ||
      !group.lineas.some((p) => p.tipo === 'revision')
    )
      group.lineas.push(line);
    groups.set(ref, group);
  }
  return [...groups.values()];
}
