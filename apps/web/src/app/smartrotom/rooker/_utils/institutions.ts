import { USER_ROLES } from "@boffmedia/shared/roles"
import type { RookerInstitution } from "../_types"

/**
 * Which session roles let a player speak for an institution. This MIRRORS the server's map
 * (`ROOKER_INSTITUTION_ROLES` in the API) and is for display only: it decides whether the
 * «Publicar como» and «Fijar en el nido» controls show. The server re-checks the roles on
 * every publish and pin, so a forged request is a 403 whatever this says. The in-game
 * session carries no roles, so those controls never show in the game window.
 */
export const INSTITUTION_ROLES: Record<RookerInstitution, readonly string[]> = {
  gobierno: [USER_ROLES.WINGULL2_GOBIERNO],
  liga: [USER_ROLES.WINGULL2_ADMIN],
}

export const INSTITUTIONS: readonly RookerInstitution[] = ["gobierno", "liga"]

/** The institutions the given roles may publish as (empty for a plain player or while loading). */
export function publishAsFor(roles: readonly string[] | undefined): RookerInstitution[] {
  if (!roles || roles.length === 0) return []
  return INSTITUTIONS.filter((inst) => INSTITUTION_ROLES[inst].some((role) => roles.includes(role)))
}

/** Whether these roles may pin trinos authored by `institution` (a plain trino has none). */
export function canPinFor(
  institution: RookerInstitution | null | undefined,
  roles: readonly string[] | undefined,
): boolean {
  return institution != null && publishAsFor(roles).includes(institution)
}
