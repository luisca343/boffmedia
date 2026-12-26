import type { RookerInstitution } from '../../../_db/schema/SmartRotomRooker';
import { USER_ROLES } from '../../_utils/auth/roles.constants';

/**
 * The two official accounts (SL4). Each is a rotom_users row with a FIXED uuid that is not
 * a Minecraft account (v4, minted once, never reused for a player), plus a Rooker profile
 * carrying `institution`. They are created by seed/rooker.ts, not by a player logging in.
 *
 * apps/api never imports @boffmedia/shared (it breaks `nest start`), so the role names come
 * from this app's own roles constants.
 */
export const INSTITUTION_UUIDS: Record<RookerInstitution, string> = {
  gobierno: '2eef9fcc-2bd6-4269-a26d-7962caaedbdd',
  liga: 'ef4d55ca-916c-4e6a-8f46-fc3edc85916e',
};

export const INSTITUTION_HANDLES: Record<RookerInstitution, string> = {
  gobierno: 'gobierno',
  liga: 'ligaboff',
};

/** rotom_users.username and the profile's display name. */
export const INSTITUTION_NAMES: Record<RookerInstitution, string> = {
  gobierno: 'Gobierno',
  liga: 'Liga Boff',
};

/**
 * Who may publish and pin as each institution. Liga Boff has no role of its own: staff of
 * the Liga hold WINGULL2_ADMIN until the owner defines one (spec Q3). Holding ANY of the
 * listed roles is enough.
 */
export const ROOKER_INSTITUTION_ROLES: Record<RookerInstitution, string[]> = {
  gobierno: [USER_ROLES.WINGULL2_GOBIERNO],
  liga: [USER_ROLES.WINGULL2_ADMIN],
};

/** Every uuid that belongs to an institution account, for people-list exclusions. */
export const INSTITUTION_UUID_LIST: string[] = Object.values(INSTITUTION_UUIDS);

/** The institutions the given roles may act as. */
export function institutionsHeldBy(
  roles: readonly string[] | undefined,
): RookerInstitution[] {
  const held = new Set(roles ?? []);
  return (Object.keys(ROOKER_INSTITUTION_ROLES) as RookerInstitution[]).filter(
    (institution) =>
      ROOKER_INSTITUTION_ROLES[institution].some((role) => held.has(role)),
  );
}

/** The institution a uuid is the house account of, or null for a player. */
export function institutionOfUuid(uuid: string): RookerInstitution | null {
  const found = (Object.keys(INSTITUTION_UUIDS) as RookerInstitution[]).find(
    (institution) => INSTITUTION_UUIDS[institution] === uuid,
  );
  return found ?? null;
}
