import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { TaxiController } from './taxi.controller';

const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

// `takeTrip` teleports a player and charges their account, so who the passenger
// is matters more than anything else on the route.
function build() {
  const taxiService = {
    takeTrip: jest.fn().mockResolvedValue({ ok: true }),
  };
  const controller = new TaxiController(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    taxiService as any,
  );
  return { controller, taxiService };
}

const req = (extra: Record<string, unknown>) => extra as any;

describe('TaxiController.takeTrip — actor identity', () => {
  it('a session without a linked mcUuid is 403 ACTOR_NOT_SELF and nobody travels', async () => {
    const { controller, taxiService } = build();
    const err = await controller
      .takeTrip({ stopId: 'centro', uuid: OTHER } as any, req({ user: {} }))
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(taxiService.takeTrip).not.toHaveBeenCalled();
  });

  it('a linked user travels as themselves', async () => {
    const { controller, taxiService } = build();
    await controller.takeTrip(
      { stopId: 'centro' } as any,
      req({ user: { mcUuid: PLAYER } }),
    );
    expect(taxiService.takeTrip).toHaveBeenCalledWith('centro', PLAYER);
  });

  it('the game server may name the passenger', async () => {
    const { controller, taxiService } = build();
    await controller.takeTrip(
      { stopId: 'centro', uuid: OTHER } as any,
      req({ serverAuthed: true }),
    );
    expect(taxiService.takeTrip).toHaveBeenCalledWith('centro', OTHER);
  });
});
