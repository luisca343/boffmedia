import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { fakeExecutionContext } from '@/_testing/nest-context';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { GobRank } from './gob-rank.decorator';
import { GobRankGuard } from './gob-rank.guard';
import { GOB_NEEDS, GobNeedKey, canDo, rankOf } from './ranks';

class Routes {
  @GobRank('multar') agente() {}
  @GobRank('anularMulta') inspector() {}
  @GobRank('publicar') alcalde() {}
  open() {}
}

const guard = new GobRankGuard(new Reflector());
const proto = Routes.prototype as unknown as Record<string, () => void>;

function run(
  handler: keyof Routes,
  user: { roles?: string[]; mcUuid?: string } | undefined,
) {
  const req: { user?: unknown; gobRank?: number } = { user };
  const ctx = fakeExecutionContext({
    request: req,
    handler: proto[handler],
    cls: Routes as never,
  });
  return { req, result: () => guard.canActivate(ctx) };
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return ((e as ForbiddenException).getResponse() as { code?: string }).code;
  }
  return undefined;
}

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

describe('rankOf', () => {
  it.each([
    [[], 0],
    [undefined, 0],
    [[USER_ROLES.WINGULL2_GOBIERNO], 1],
    [[USER_ROLES.WINGULL2_AGENTE], 1],
    [[USER_ROLES.WINGULL2_INSPECTOR], 2],
    [[USER_ROLES.WINGULL2_ALCALDE], 3],
    [[USER_ROLES.WINGULL2_ADMIN], 3],
    [[USER_ROLES.BOFF_ADMIN], 3],
    [[USER_ROLES.WINGULL2_GOBIERNO, USER_ROLES.WINGULL2_INSPECTOR], 2],
  ])('%j -> %i', (roles, expected) => {
    expect(rankOf(roles as string[] | undefined)).toBe(expected);
  });
});

describe('canDo', () => {
  it('explains the minimum rank', () => {
    expect(canDo([USER_ROLES.WINGULL2_AGENTE], 'anularMulta')).toEqual({
      ok: false,
      why: 'Reservado a Inspector o superior.',
    });
    expect(canDo([USER_ROLES.WINGULL2_AGENTE], 'multar').ok).toBe(true);
  });

  it('keeps the NEEDS table in the three tiers', () => {
    for (const k of Object.keys(GOB_NEEDS) as GobNeedKey[]) {
      expect([1, 2, 3]).toContain(GOB_NEEDS[k]);
    }
  });
});

describe('GobRankGuard', () => {
  it('lets a route without @GobRank through', () => {
    expect(run('open', undefined).result()).toBe(true);
  });

  it.each([
    ['agente', 'agente', USER_ROLES.WINGULL2_AGENTE, true],
    ['agente', 'inspector', USER_ROLES.WINGULL2_AGENTE, false],
    ['agente', 'alcalde', USER_ROLES.WINGULL2_AGENTE, false],
    ['inspector', 'agente', USER_ROLES.WINGULL2_INSPECTOR, true],
    ['inspector', 'inspector', USER_ROLES.WINGULL2_INSPECTOR, true],
    ['inspector', 'alcalde', USER_ROLES.WINGULL2_INSPECTOR, false],
    ['alcalde', 'alcalde', USER_ROLES.WINGULL2_ALCALDE, true],
    ['admin', 'alcalde', USER_ROLES.WINGULL2_ADMIN, true],
    ['bare WINGULL2_GOBIERNO', 'agente', USER_ROLES.WINGULL2_GOBIERNO, true],
    [
      'bare WINGULL2_GOBIERNO',
      'inspector',
      USER_ROLES.WINGULL2_GOBIERNO,
      false,
    ],
  ] as const)('%s on the %s route -> %s', (_who, route, role, allowed) => {
    const { result } = run(route, { roles: [role], mcUuid: UUID });
    if (allowed) expect(result()).toBe(true);
    else expect(codeOf(result)).toBe(ApiErrorCode.RANK_INSUFFICIENT);
  });

  it('refuses a citizen and an anonymous caller with RANK_INSUFFICIENT', () => {
    expect(codeOf(run('agente', { roles: [], mcUuid: UUID }).result)).toBe(
      ApiErrorCode.RANK_INSUFFICIENT,
    );
    expect(codeOf(run('agente', undefined).result)).toBe(
      ApiErrorCode.RANK_INSUFFICIENT,
    );
  });

  it('refuses a ranked session with no linked Minecraft account (ACTOR_NOT_SELF)', () => {
    const { result } = run('agente', { roles: [USER_ROLES.WINGULL2_ALCALDE] });
    expect(codeOf(result)).toBe(ApiErrorCode.ACTOR_NOT_SELF);
  });

  it('sets req.gobRank for in-service checks', () => {
    const { req, result } = run('agente', {
      roles: [USER_ROLES.WINGULL2_INSPECTOR],
      mcUuid: UUID,
    });
    result();
    expect(req.gobRank).toBe(2);
  });
});
