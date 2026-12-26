import { currentRoles, USER_ROLES } from '@api/_utils/auth/roles.constants';

const allowed = new Set<string>([
  USER_ROLES.WINGULL2_ADMIN,
  USER_ROLES.WINGULL2_FURRET,
  USER_ROLES.WINGULL2_GOBIERNO,
  USER_ROLES.WINGULL2_AGENTE,
  USER_ROLES.WINGULL2_INSPECTOR,
  USER_ROLES.WINGULL2_ALCALDE,
]);

export function rotomRoles(roles: unknown): string[] {
  return currentRoles(roles).filter((role) => allowed.has(role));
}

// Internal transport from Passport to the guard. Never populate website roles.
export const ROTOM_ROLES = Symbol('rotomRoles');
