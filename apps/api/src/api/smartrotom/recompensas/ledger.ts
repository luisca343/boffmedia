import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';
import type { MySql2Database } from 'drizzle-orm/mysql2';
import { firstFreeSlot } from '../apps/app-grid.constants';
import { download, visible, storeEnabled } from './store';
import { isGridSlot } from '../apps/app-grid.constants';
import { isEssential } from '../apps/app-access';
import { receipt, validate, type Line } from './reward';
import { parcelKey } from './confirmed';
import { planExtras } from './extras';
import type { StarbankFacadeService } from '../starbank/starbank.facade.service';
type Bank = Pick<
  StarbankFacadeService,
  'resolveMintAccounts' | 'mintRewardInTransaction' | 'pushBalanceToGame'
>;
import { createHash } from 'node:crypto';

export type DB = MySql2Database<Record<string, never>>;
type Reader = Pick<DB, 'execute'>;
type App = {
  id: number;
  name: string;
  url: string | null;
  clave: string | null;
  active: number;
};
type Owned = { app_id: number; slot: number | null };
async function rows<T>(tx: Reader, query: SQL) {
  const [result] = await tx.execute(query);
  return result as unknown as T[];
}
async function lock(tx: Reader, user: string) {
  return (
    (
      await rows(
        tx,
        sql`SELECT uuid FROM rotom_users WHERE uuid=${user} FOR UPDATE`,
      )
    ).length > 0
  );
}
async function inventory(tx: Reader, user: string) {
  const dock = await rows<Owned>(
    tx,
    sql`SELECT app_id, \`order\` AS slot FROM rotom_user_apps WHERE uuid=${user} FOR UPDATE`,
  );
  const rights = await rows<Owned>(
    tx,
    sql`SELECT app_id FROM rotom_user_app_unlocks WHERE uuid=${user} FOR UPDATE`,
  );
  return {
    owned: new Set(rights.map((x) => x.app_id)),
    installed: new Set(dock.map((x) => x.app_id)),
    taken: new Set(dock.flatMap((x) => (x.slot === null ? [] : [x.slot]))),
  };
}
async function install(
  tx: Reader,
  user: string,
  id: number,
  taken: Set<number>,
) {
  const slot = firstFreeSlot(taken);
  if (slot === null) return false;
  await tx.execute(
    sql`INSERT INTO rotom_user_apps (uuid, app_id, \`order\`) VALUES (${user},${id},${slot})`,
  );
  taken.add(slot);
  return true;
}
export const initial = [
  'chatapp',
  'camara',
  'notas',
  'mapa',
  'pasaporte',
  'misiones',
];
// Same transaction as the profile insert. Fail as a unit if the catalogue isn't ready.
export async function welcome(tx: Reader, user: string) {
  const apps = await rows<App>(
    tx,
    sql`SELECT id,clave FROM rotom_apps WHERE active=1 AND clave IN (${sql.join(
      initial.map((k) => sql`${k}`),
      sql`,`,
    )})`,
  );
  const taken = new Set<number>();
  for (const key of initial) {
    const app = apps.find((a) => a.clave === key);
    if (!app) throw new ConflictException('Missing starter app: ' + key);
    await tx.execute(
      sql`INSERT INTO rotom_user_app_unlocks (uuid,app_id,origen) VALUES (${user},${app.id},'inicial')`,
    );
    await install(tx, user, app.id, taken);
  }
}
export async function hasPC(tx: Reader, user: string) {
  return (
    (
      await rows(
        tx,
        sql`SELECT a.id FROM rotom_apps a JOIN rotom_user_app_unlocks u ON u.app_id=a.id WHERE u.uuid=${user} AND a.clave='pc' AND a.active=1`,
      )
    ).length === 1
  );
}
export async function myApps(tx: Reader, user: string) {
  const apps = await rows<App & { installed: number; slot: number | null }>(
    tx,
    sql`SELECT a.id,a.name,a.clave,a.url,d.\`order\` AS slot,CASE WHEN d.app_id IS NULL THEN 0 ELSE 1 END AS installed
 FROM rotom_user_app_unlocks u JOIN rotom_apps a ON a.id=u.app_id LEFT JOIN rotom_user_apps d ON d.uuid=u.uuid AND d.app_id=u.app_id
 WHERE u.uuid=${user} AND a.active=1 ORDER BY a.name`,
  );
  const slots = await rows<{ slot: number | null }>(
    tx,
    sql`SELECT \`order\` AS slot FROM rotom_user_apps WHERE uuid=${user}`,
  );
  const reserved = [
    ...new Set(
      slots.flatMap(({ slot }) =>
        slot !== null && isGridSlot(slot) ? [slot] : [],
      ),
    ),
  ];
  return apps
    .filter(visible)
    .map(({ id, name, installed, clave, url, slot }, i) => ({
      ...(i === 0 ? { occupiedSlots: reserved } : {}),
      slot,
      id,
      name,
      url,
      clave,
      installed,
      essential:
        isEssential(name, url) ||
        isEssential(clave ?? '') ||
        clave === 'rotomstore',
    }));
}
export async function availableApps(tx: Reader, user: string) {
  if (!user || !storeEnabled()) return [];
  const rowsForPlayer = await rows<App>(
    tx,
    sql`
    SELECT a.id,a.name,a.clave,a.url FROM rotom_apps a
    LEFT JOIN rotom_user_app_unlocks u ON u.uuid=${user} AND u.app_id=a.id
    WHERE a.active=1 AND u.app_id IS NULL ORDER BY a.name`,
  );
  return rowsForPlayer.flatMap((app) => {
    const card = download(app);
    return card
      ? [
          {
            id: app.id,
            name: app.name,
            url: app.url,
            clave: app.clave,
            es: card.es,
            en: card.en,
          },
        ]
      : [];
  });
}
export async function changeApp(
  db: DB,
  user: string,
  id: number,
  add: boolean,
) {
  return db.transaction(async (tx) => {
    if (!(await lock(tx, user))) throw new NotFoundException();
    const [app] = await rows<App>(
      tx,
      sql`SELECT id,name,url,clave,active FROM rotom_apps WHERE id=${id} FOR UPDATE`,
    );
    const inv = await inventory(tx, user);
    // Closed catalogue. A direct request cannot mint a permanent right.
    if (
      !app ||
      !app.active ||
      !visible(app) ||
      (!inv.owned.has(id) && (!add || !download(app)))
    )
      throw new ForbiddenException();
    if (!add) {
      if (
        isEssential(app.name, app.url) ||
        isEssential(app.clave ?? '') ||
        app.clave === 'rotomstore'
      )
        throw new ForbiddenException();
      if (!inv.installed.has(id)) throw new ForbiddenException();
      await tx.execute(
        sql`DELETE FROM rotom_user_apps WHERE uuid=${user} AND app_id=${id}`,
      );
    } else {
      if (inv.installed.has(id) || !(await install(tx, user, id, inv.taken)))
        throw new ConflictException();
      if (!inv.owned.has(id))
        await tx.execute(
          sql`INSERT INTO rotom_user_app_unlocks (uuid,app_id,origen) VALUES (${user},${id},'libre')`,
        );
    }
    return { success: true };
  });
}
type Stored = { premio: string; estado: Line['estado']; huella: string };
async function stored(tx: Reader, server: string, key: string) {
  return rows<Stored>(
    tx,
    sql`SELECT premio,estado,huella FROM reward_deliveries WHERE servidor=${server} AND clave=${key} ORDER BY posicion`,
  );
}
export async function lookup(tx: Reader, server: string, key: string) {
  const saved = await stored(tx, server, key);
  if (!saved.length) throw new NotFoundException();
  return receipt(
    server,
    key,
    saved.map(({ premio, estado }) => ({ premio, estado })),
  );
}
// Only enrich the signed-in player's reward notifications on this page.
// Never send the stored rule, mission key or other undisclosed prizes to the phone.
type Award = {
  app: string;
  estado: Line['estado'];
  name: string;
  url: string | null;
};
export async function inboxAwards(tx: Reader, user: string, keys: string[]) {
  const awards = new Map<string, Award[]>();
  if (!keys.length) return awards;
  const data = await rows<Award & { notice: string }>(
    tx,
    sql`
    SELECT SHA2(CONCAT(d.servidor, ':', d.clave), 256) AS notice,
           a.clave AS app, d.estado, a.name, a.url
    FROM reward_deliveries d JOIN rotom_apps a ON d.premio = CONCAT('app:', a.clave)
    WHERE d.uuid = ${user} AND SHA2(CONCAT(d.servidor, ':', d.clave), 256) IN
      (${sql.join(
        keys.map((key) => sql`${key}`),
        sql`,`,
      )})
    ORDER BY d.posicion`,
  );
  for (const { notice, ...item } of data) {
    const list = awards.get(notice) ?? [];
    list.push(item);
    awards.set(notice, list);
  }
  return awards;
}

export async function deliver(
  db: DB,
  raw: unknown,
  server: string,
  bank?: Bank,
) {
  const f = validate(raw, server);
  const { jugador: user, clave: key, regla } = f;
  const extra = planExtras(f);
  const money = extra?.find((p) => p.tipo === 'dinero');
  // Check immutable receipts before contacting the bank. Recheck under the user lock below.
  const paidBefore = money && (await stored(db, server, key)).length > 0;
  const accounts =
    money && !paidBefore ? await bank?.resolveMintAccounts(user) : null;
  const delivered = await db.transaction(async (tx) => {
    if (!(await lock(tx, user)))
      return { result: receipt(server, key, [], 'sin_perfil') };
    const saved = await stored(tx, server, key);
    if (saved.length) {
      if (saved.some((r) => r.huella !== regla.huella))
        return { result: receipt(server, key, [], 'revision') };
      return {
        result: receipt(
          server,
          key,
          saved.map(({ premio, estado }) => ({ premio, estado })),
        ),
      };
    }
    if (!extra || (money && (!accounts || !bank)))
      return { result: receipt(server, key, [], 'revision') };
    const inv = await inventory(tx, user);
    const keys = regla.premios.flatMap((p) =>
      p.tipo === 'app' ? [p.app] : [],
    );
    const apps = !keys.length
      ? []
      : await rows<App>(
          tx,
          sql`SELECT id,name,url,clave FROM rotom_apps WHERE active=1 AND clave IN (${sql.join(
            keys.map((k) => sql`${k}`),
            sql`,`,
          )}) ORDER BY id FOR UPDATE`,
        );
    if (!keys.every((k) => apps.some((a) => a.clave === k && visible(a))))
      return { result: receipt(server, key, [], 'revision') };
    const lines: Line[] = [];
    let index = 0;
    for (const prize of regla.premios) {
      if (prize.tipo !== 'app') {
        const grant = extra[index++];
        const premio = grant.tipo + ':' + grant.clave;
        let estado: Line['estado'] = 'concedido';
        if (grant.tipo === 'titulo') {
          const existing = await rows<{ premio: string }>(
            tx,
            sql`SELECT premio FROM reward_deliveries WHERE servidor=${server} AND uuid=${user} AND premio=${premio} LIMIT 1`,
          );
          if (existing.length) estado = 'ya_tenido';
        } else if (grant.tipo === 'objeto') {
          const link = parcelKey(server, key, premio);
          await tx.execute(
            sql`INSERT INTO rotom_inventory (uuid,item_id,item_data,item_type,amount,source_type,used) VALUES (${user},${grant.item},${link},'item',${grant.cantidad},'misiones',0)`,
          );
        }
        await tx.execute(
          sql`INSERT INTO reward_deliveries (clave,premio,posicion,estado,servidor,uuid,mision,periodo,version,huella,regla) VALUES (${key},${premio},${lines.length},${estado},${server},${user},${f.mision},${f.periodo},${regla.version},${regla.huella},${JSON.stringify({ ...regla, otorgado: grant })})`,
        );
        lines.push({ premio, estado });
        continue;
      }
      const k = prize.app;
      const app = apps.find((a) => a.clave === k)!;
      const previous = inv.owned.has(app.id) || inv.installed.has(app.id);
      if (!inv.owned.has(app.id))
        await tx.execute(
          sql`INSERT INTO rotom_user_app_unlocks (uuid,app_id,origen,entrega) VALUES (${user},${app.id},${previous ? 'previa' : 'mision'},${key})`,
        );
      const estado = previous
        ? 'ya_tenido'
        : (await install(tx, user, app.id, inv.taken))
          ? 'concedido'
          : 'sin_sitio';
      const premio = 'app:' + k;
      await tx.execute(
        sql`INSERT INTO reward_deliveries (clave,premio,posicion,estado,servidor,uuid,mision,periodo,version,huella,regla) VALUES (${key},${premio},${lines.length},${estado},${server},${user},${f.mision},${f.periodo},${regla.version},${regla.huella},${JSON.stringify(regla)})`,
      );
      lines.push({ premio, estado });
    }
    const noticeKey = createHash('sha256')
      .update(server + ':' + key)
      .digest('hex');
    const names = apps.map((a) => a.name).join(', ');
    const body = extra.length
      ? 'Consulta la entrega en Misiones.'
      : lines.some((l) => l.estado === 'sin_sitio')
        ? names + '. Libera espacio y abre Ajustes → Mis apps.'
        : names + '. Puedes consultarlas en Ajustes → Mis apps.';
    const title = 'Misión completada';
    await tx.execute(
      sql`INSERT INTO rotom_notifications (user_uuid,type,title,body,clave) VALUES (${user},'misiones',${title},${body},${noticeKey})`,
    );
    const [notice] = await rows<{ id: number; createdAt: Date }>(
      tx,
      sql`SELECT id,created_at AS createdAt FROM rotom_notifications WHERE clave=${noticeKey}`,
    );
    if (money && accounts && bank) {
      const paid = await bank.mintRewardInTransaction(tx, {
        ...accounts,
        amount: money.cantidad,
        reason: 'Misión · ' + money.nombre,
        idempotencyKey: 'npc:' + noticeKey,
      });
      if (paid.replayed)
        throw new ConflictException('Inconsistent reward receipt');
    }
    return {
      result: receipt(server, key, lines),
      aviso: !keys.length
        ? undefined
        : {
            contrato: 'aviso',
            version: 1,
            evento: 'apps:unlocked',
            clave: 'aviso:' + noticeKey,
            jugador: user,
            apps: keys,
          },
      notification: {
        ...notice,
        ...(extra.length
          ? {
              extras: extra.map((p) => {
                if (p.tipo === 'dinero')
                  return { tipo: p.tipo, cantidad: p.cantidad };
                if (p.tipo === 'objeto')
                  return {
                    tipo: p.tipo,
                    nombre: p.nombre,
                    cantidad: p.cantidad,
                    estado: 'pendiente',
                  };
                return {
                  tipo: p.tipo,
                  nombre: p.nombre,
                  previo: lines.some(
                    (l) =>
                      l.premio === 'titulo:' + p.clave &&
                      l.estado === 'ya_tenido',
                  ),
                };
              }),
            }
          : {}),
        premios: lines
          .filter((l) => l.premio.startsWith('app:'))
          .map(({ estado }, i) => {
            const app = apps.find((a) => a.clave === keys[i])!;
            return { app: keys[i], estado, name: app.name, url: app.url };
          }),
        userUuid: user,
        type: 'misiones',
        title,
        body,
        isRead: false,
        link: null,
      },
    };
  });
  if (money && delivered.notification) await bank?.pushBalanceToGame(user);
  return delivered;
}
