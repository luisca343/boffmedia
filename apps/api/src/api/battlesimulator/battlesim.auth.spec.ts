import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { UserThrottlerGuard } from '@api/_utils/guards/user-throttler.guard';
import { DesktopOrUserAuthGuard } from '@api/packs/guards/desktop-or-user-auth.guard';
import { BattlesimController } from './battlesim.controller';

describe('Battlesim dual-session routes', () => {
  const reflector = new Reflector();

  it.each([
    'wsTicket',
    'listReplays',
    'upsertReplay',
    'listTeams',
    'upsertTeam',
    'deleteTeam',
  ] as const)('authenticates %s before throttling by account', (method) => {
    const handler = BattlesimController.prototype[method];
    expect(
      reflector.getAllAndOverride(IS_PUBLIC_KEY, [
        handler,
        BattlesimController,
      ]),
    ).toBe(true);
    expect(reflector.get(GUARDS_METADATA, handler)).toEqual([
      DesktopOrUserAuthGuard,
      UserThrottlerGuard,
    ]);
  });
});
