// Deliberately duplicated from `packages/shared/src/roles.ts` rather than imported: pulling
// that package into the API's compilation widens tsc's rootDir to the monorepo root, which
// moves the build output from `dist/main.js` to `dist/apps/api/src/main.js` and breaks
// `nest start`. Keep the two files in step by hand.
export const USER_ROLES = {
  BOFF_ADMIN: 'BOFF_ADMIN',
  // Boffmedia admin sub-roles (can also hold BOFF_ADMIN for backward compatibility).
  // These allow fine-grained access within the admin console.
  BOFF_ADMIN_CONTENT: 'BOFF_ADMIN_CONTENT', // Events, tournaments, games, achievements, moderation, content
  BOFF_ADMIN_RELEASE: 'BOFF_ADMIN_RELEASE', // Desktop builds, pack releases
  // A role of the website. The LuckPerms group `wingull2_admin` shares its name, never its holders.
  WINGULL2_ADMIN: 'WINGULL2_ADMIN',
  WINGULL2_FURRET: 'WINGULL2_FURRET',
  // Opens /smartrotom/gobierno. The three officer ranks are titles, not extra access —
  // an officer's rank is the highest one they hold.
  WINGULL2_GOBIERNO: 'WINGULL2_GOBIERNO',
  WINGULL2_AGENTE: 'WINGULL2_AGENTE',
  WINGULL2_INSPECTOR: 'WINGULL2_INSPECTOR',
  WINGULL2_ALCALDE: 'WINGULL2_ALCALDE',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

/**
 * What the roles of the Wingull 2 world were called until December 2026. A session keeps the names it was opened
 * with: seven days in the API, thirty in the web cookie. Until those run out, a role under its old name counts as
 * the same role, and this is the only place that knows it.
 *
 * TO BE REMOVED from 2027-03-01 on, together with the functions below that read it and everything that
 * calls them.
 */
export const LEGACY_ROLE_NAMES: Readonly<Record<string, UserRole>> = {
  ROTOM_ADMIN: USER_ROLES.WINGULL2_ADMIN,
  ROTOM_FURRET: USER_ROLES.WINGULL2_FURRET,
  GOBIERNO: USER_ROLES.WINGULL2_GOBIERNO,
  GOB_AGENTE: USER_ROLES.WINGULL2_AGENTE,
  GOB_INSPECTOR: USER_ROLES.WINGULL2_INSPECTOR,
  GOB_ALCALDE: USER_ROLES.WINGULL2_ALCALDE,
};

const hasOldName = (role: string): boolean =>
  Object.prototype.hasOwnProperty.call(LEGACY_ROLE_NAMES, role);

/** The name a role has today. */
export const currentRole = (role: string): string =>
  hasOldName(role) ? LEGACY_ROLE_NAMES[role] : role;

/** The roles under the names they have today, each once. Anything that is not a list of names holds no role. */
export function currentRoles(roles: unknown): string[] {
  if (!Array.isArray(roles)) return [];
  const names = roles.filter((r): r is string => typeof r === 'string');
  return [...new Set(names.map(currentRole))];
}

/**
 * The same roles under both names, for what leaves the API as a session: a web or an API still on the previous
 * version only knows the old ones. Whoever is up to date reads them back through `currentRoles`.
 */
export function rolesForClients(roles: readonly string[]): string[] {
  const now = currentRoles(roles);
  const old = Object.keys(LEGACY_ROLE_NAMES).filter((name) =>
    now.includes(LEGACY_ROLE_NAMES[name]),
  );
  return [...now, ...old];
}

/** Every name these roles may be stored under, so a query by name works before and after migration 0053. */
export const storedRoleNames = (roles: readonly UserRole[]): string[] =>
  rolesForClients(roles);

// Highest first — the officer's rank is the first of these they hold.
export const GOBIERNO_RANKS = [
  { role: USER_ROLES.WINGULL2_ALCALDE, label: 'Alcalde', prefix: 'A' },
  { role: USER_ROLES.WINGULL2_INSPECTOR, label: 'Inspector', prefix: 'I' },
  { role: USER_ROLES.WINGULL2_AGENTE, label: 'Agente', prefix: 'G' },
] as const;

/**
 * The roles that make an account an administrative one, and therefore the roles
 * that MUST carry a second factor (see `auth/two-factor`).
 *
 * Includes:
 * - BOFF_ADMIN: full admin (publishes packs/desktop releases, moderates content, manages events)
 * - BOFF_ADMIN_RELEASE: can publish desktop releases to all users (critical access)
 * - BOFF_ADMIN_CONTENT: can moderate content and manage events (reaches all users)
 * - WINGULL2_ADMIN: runs the in-game economy and player administration
 *
 * Sub-roles (BOFF_ADMIN_*) require 2FA to prevent privilege escalation and ensure
 * accountability for high-impact changes (especially releases that reach every player).
 *
 * The officer ranks are deliberately absent: they are titles inside the
 * SmartRotom fiction, not access to the platform.
 */
export const ADMIN_ROLES: readonly UserRole[] = [
  USER_ROLES.BOFF_ADMIN,
  USER_ROLES.BOFF_ADMIN_CONTENT,
  USER_ROLES.BOFF_ADMIN_RELEASE,
  USER_ROLES.WINGULL2_ADMIN,
];

/** True when the account holds a role that requires two-factor authentication. */
export const holdsAdminRole = (roles: readonly string[] | undefined): boolean =>
  currentRoles(roles).some((r) => ADMIN_ROLES.includes(r as UserRole));
