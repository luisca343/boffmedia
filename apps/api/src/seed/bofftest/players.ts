import * as bcrypt from 'bcrypt';
import { minecraftAvatarUrl } from '@boffmedia/asset-paths';
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import {
  boffMediaRoles,
  boffMediaUserRoles,
  boffMediaUsers,
} from '../../_db/schema/BoffMedia';
import {
  rotomApps,
  rotomUserApps,
  rotomUsers,
} from '../../_db/schema/SmartRotom';
import { rookerProfiles } from '../../_db/schema/SmartRotomRooker';
import { firstFreeSlot } from '../../api/smartrotom/apps/app-grid.constants';
import { baseHandle, dedupeHandle } from '../../api/smartrotom/rooker/handle';
import { ROSTER } from './roster';
import { insertId, type SeedTransaction } from './rows';

export interface Player {
  name: string;
  uuid: string;
  userId: number;
}

const APPS = [
  ['Notas', 'notas'],
  ['Furret Today', 'furrettoday'],
  ['Pokedex', 'pokedex'],
  ['Rooker', 'rooker'],
  ['ChatApp', 'chatapp'],
  ['Pasaporte', 'pasaporte'],
  ['StarBank', 'starbank'],
  ['Wigglypop', 'wigglypop'],
  ['Liga', 'liga'],
  ['Arcade', 'arcade'],
  ['Gobierno', 'gobierno'],
] as const;

export async function seedPlayers(tx: SeedTransaction): Promise<Player[]> {
  const apps: { id: number; url: string }[] = [];
  for (const [name, url] of APPS) {
    const [app] = await tx
      .select()
      .from(rotomApps)
      .where(or(eq(rotomApps.url, url), eq(rotomApps.name, name)))
      .orderBy(asc(rotomApps.id))
      .limit(1);
    if (!app) {
      apps.push({ id: await insertId(tx, rotomApps, { name, url }), url });
    } else if (app.active) {
      // The bootstrap registers ChatApp, StarBank and Pokedex with no href.
      if (!app.url)
        await tx
          .update(rotomApps)
          .set({ url })
          .where(and(eq(rotomApps.id, app.id), isNull(rotomApps.url)));
      apps.push({ id: app.id, url });
    }
  }
  const handles = new Set(
    (
      await tx.select({ handle: rookerProfiles.handle }).from(rookerProfiles)
    ).map(({ handle }) => handle.toLowerCase()),
  );
  const players: Player[] = [];

  for (const [name, username, uuid, grants] of ROSTER) {
    const [existing] = await tx
      .select()
      .from(boffMediaUsers)
      .where(eq(boffMediaUsers.username, username))
      .limit(1);
    if (username === 'Luisca' && (!existing || existing.deletedAt)) {
      throw new Error(
        'Restore the existing Luisca account before loading the 19-player seed.',
      );
    }
    if (username === 'Luisca' && !existing?.uuid) {
      throw new Error(
        'Luisca must already be linked to Luisca343 so his seeded ChatApp and Rooker data is visible when signed in.',
      );
    }
    if (existing && (existing.deletedAt || existing.uuid !== uuid)) {
      throw new Error(
        'Boffmedia account does not match the roster: ' + username,
      );
    }

    await tx
      .insert(rotomUsers)
      .values({ username: name, uuid })
      .onDuplicateKeyUpdate({ set: { uuid: sql`uuid` } });
    const userId =
      existing?.id ??
      (await insertId(tx, boffMediaUsers, {
        username,
        uuid,
        email: username.toLowerCase() + '@bofftest.invalid',
        emailVerified: true,
        password: await bcrypt.hash('12345678', 12),
        locale: 'es',
        ...(name === 'Stardust_D_Gash'
          ? { profilePicture: minecraftAvatarUrl(uuid) }
          : {}),
      }));
    players.push({ name, uuid, userId });

    const [profile] = await tx
      .select({ uuid: rookerProfiles.uuid })
      .from(rookerProfiles)
      .where(eq(rookerProfiles.uuid, uuid));
    if (!profile) {
      const handle = dedupeHandle(baseHandle(name), handles);
      handles.add(handle);
      await tx
        .insert(rookerProfiles)
        .values({ uuid, handle, displayName: name });
    }

    // Preserve Luisca's existing app preferences and role grants as well.
    if (username === 'Luisca') continue;
    for (const name of grants) {
      await tx
        .insert(boffMediaRoles)
        .values({ name })
        .onDuplicateKeyUpdate({ set: { name: sql`name` } });
      const [role] = await tx
        .select()
        .from(boffMediaRoles)
        .where(eq(boffMediaRoles.name, name));
      const [grant] = await tx
        .select({ id: boffMediaUserRoles.id })
        .from(boffMediaUserRoles)
        .where(
          and(
            eq(boffMediaUserRoles.userId, userId),
            eq(boffMediaUserRoles.roleId, role.id),
          ),
        );
      if (!grant)
        await tx.insert(boffMediaUserRoles).values({ userId, roleId: role.id });
    }
    const assigned = await tx
      .select()
      .from(rotomUserApps)
      .where(eq(rotomUserApps.uuid, uuid));
    const appIds = new Set(assigned.map(({ appId }) => appId));
    const taken = new Set(
      assigned.flatMap(({ order }) => (order === null ? [] : [order])),
    );
    for (const { id, url } of apps) {
      if (
        appIds.has(id) ||
        (url === 'gobierno' &&
          !grants.some((role) => role === 'WINGULL2_GOBIERNO'))
      )
        continue;
      const order = firstFreeSlot(taken);
      if (order === null) break;
      await tx
        .insert(rotomUserApps)
        .values({ uuid, appId: id, order })
        .onDuplicateKeyUpdate({ set: { appId: sql`app_id` } });
      taken.add(order);
    }
  }
  return players;
}
