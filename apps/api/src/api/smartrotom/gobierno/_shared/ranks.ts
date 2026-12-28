import { actingUuid } from '@api/_utils/auth/actor';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';

// One rank table for the whole of Gobierno. The server is the only place that decides who may do
// what; the web reads the answer from GET gobierno/me and never derives rank from roles.
// 0 citizen · 1 Agente · 2 Inspector · 3 Alcalde. WINGULL2_ADMIN / BOFF_ADMIN act as Alcalde.

export type GobRankLevel = 0 | 1 | 2 | 3;

// Minimum rank per action (the design prototype's NEEDS map, plus `ver` for staff reads).
export const GOB_NEEDS = {
  ver: 1,
  revisar: 1,
  resolver: 1,
  archivar: 1,
  multar: 1,
  buscar: 1,
  capturar: 1,
  bitacora: 1,
  recordar: 1,
  nota: 1,
  expediente: 1,
  apelacion: 2,
  cerrarCaso: 2,
  subasta: 2,
  parcela: 2,
  zona: 2,
  anularMulta: 2,
  tesoreria: 3,
  nombrar: 3,
  publicar: 3,
  consulta: 3,
  normativa: 3,
  evento: 3,
} as const satisfies Record<string, GobRankLevel>;

export type GobNeedKey = keyof typeof GOB_NEEDS;

export const GOB_RANK_NAMES = ['', 'Agente', 'Inspector', 'Alcalde'] as const;

// Rules the owner confirmed (Q1): 7 days to pay a fine, appeal until 7 days after paying it,
// 5.000 ₽ fine cap, 200 ₽ minimum raise on an auction.
export const GOB_RULES = {
  multaMax: 5000,
  payDays: 7,
  appealDays: 7,
  bidStep: 200,
} as const;

// «En línea» = the player was seen by the game within this window (owner U12).
export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export function isOnline(
  lastSeenAt: Date | null | undefined,
  now: number = Date.now(),
): boolean {
  return !!lastSeenAt && now - lastSeenAt.getTime() <= ONLINE_WINDOW_MS;
}

export function isGobAdmin(roles: readonly string[] | undefined): boolean {
  return (
    !!roles &&
    (roles.includes(USER_ROLES.WINGULL2_ADMIN) ||
      roles.includes(USER_ROLES.BOFF_ADMIN))
  );
}

export function rankOf(roles: readonly string[] | undefined): GobRankLevel {
  if (!roles) return 0;
  if (isGobAdmin(roles) || roles.includes(USER_ROLES.WINGULL2_ALCALDE))
    return 3;
  if (roles.includes(USER_ROLES.WINGULL2_INSPECTOR)) return 2;
  // A bare WINGULL2_GOBIERNO role (no title) is an Agente.
  if (
    roles.includes(USER_ROLES.WINGULL2_AGENTE) ||
    roles.includes(USER_ROLES.WINGULL2_GOBIERNO)
  ) {
    return 1;
  }
  return 0;
}

export function rankName(rank: number): string {
  return GOB_RANK_NAMES[rank] ?? '';
}

export function rankWhy(minRank: number): string {
  return `Reservado a ${rankName(minRank) || 'un rango superior'} o superior.`;
}

export function canDo(
  roles: readonly string[] | undefined,
  key: GobNeedKey,
): { ok: boolean; why?: string } {
  const need = GOB_NEEDS[key];
  if (rankOf(roles) >= need) return { ok: true };
  return { ok: false, why: rankWhy(need) };
}

/**
 * The officer a staff mutation is recorded against: always the session's uuid. A uuid still sent
 * in the body by an older page is accepted only when it matches the session (403 ACTOR_NOT_SELF
 * otherwise) and is never trusted over it.
 */
export function officerOf(session: string, claimed?: string): string {
  return (
    actingUuid(claimed, { serverAuthed: false, mcUuid: session }) ?? session
  );
}
