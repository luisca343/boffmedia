import { USER_ROLES } from '@api/_utils/auth/roles.constants';

const allowed = new Set<string>([
  USER_ROLES.ROTOM_ADMIN,
  USER_ROLES.ROTOM_FURRET,
  USER_ROLES.GOBIERNO,
  USER_ROLES.GOB_AGENTE,
  USER_ROLES.GOB_INSPECTOR,
  USER_ROLES.GOB_ALCALDE,
]);

export function rotomRoles(roles: unknown): string[] {
  return Array.isArray(roles) ? roles.filter((role) => allowed.has(role)) : [];
}

// Internal transport from Passport to the guard. Never populate website roles.
export const ROTOM_ROLES = Symbol('rotomRoles');
