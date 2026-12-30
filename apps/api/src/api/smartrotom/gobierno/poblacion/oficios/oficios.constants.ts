// Deliberately duplicated from `packages/shared/src/oficios.ts`, for the reason given in `roles.constants.ts`.
// The spec fails when the two lists differ.

/**
 * The trades a citizen can hold in Wingull 2. Each one is a LuckPerms group with the same name in lower case, which
 * the game server gives and takes to match this list. Being an administrator of the website is not a trade:
 * `wingull2_admin` never belongs here.
 */
export const OFICIOS = [
  'WINGULL2_MECANICO',
  'WINGULL2_GRUISTA',
  'WINGULL2_CONDUCTOR_AUTOBUS',
] as const;

export type OficioId = (typeof OFICIOS)[number];

export const oficioOf = (value: string): OficioId | undefined =>
  OFICIOS.find((id) => id === value);
