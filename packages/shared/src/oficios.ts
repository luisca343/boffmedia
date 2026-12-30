/**
 * The trades a citizen can hold in Wingull 2. Each one is a LuckPerms group with the same name in lower case, which
 * the game server gives and takes to match the list of the website. Being an administrator of the website is not a
 * trade: `wingull2_admin` never belongs here.
 */
export const OFICIOS = [
  'WINGULL2_MECANICO',
  'WINGULL2_GRUISTA',
  'WINGULL2_CONDUCTOR_AUTOBUS',
] as const;

export type OficioId = (typeof OFICIOS)[number];
