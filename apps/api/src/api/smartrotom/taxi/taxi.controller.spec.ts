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
    listMyTrips: jest.fn().mockResolvedValue({ trips: [], since: null }),
    quote: jest.fn().mockResolvedValue({}),
    myStatus: jest.fn().mockResolvedValue({}),
  };
  const controller = new TaxiController(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    taxiService as any,
    {} as any,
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
    expect(taxiService.takeTrip).toHaveBeenCalledWith(
      'centro',
      PLAYER,
      undefined,
    );
  });

  it('the game server may name the passenger', async () => {
    const { controller, taxiService } = build();
    await controller.takeTrip(
      { stopId: 'centro', uuid: OTHER } as any,
      req({ serverAuthed: true }),
    );
    expect(taxiService.takeTrip).toHaveBeenCalledWith(
      'centro',
      OTHER,
      undefined,
    );
  });
});

describe('TaxiController.listMyTrips — only your own history', () => {
  it('passes the session uuid and nothing else', async () => {
    const { controller, taxiService } = build();
    await controller.listMyTrips(PLAYER);
    expect(taxiService.listMyTrips).toHaveBeenCalledWith(PLAYER);
    expect(taxiService.listMyTrips).toHaveBeenCalledTimes(1);
  });

  it('takes no query or body parameter, so another player cannot be requested', () => {
    // The route handler's only argument is the decorated session uuid.
    expect(TaxiController.prototype.listMyTrips.length).toBe(1);
  });
});

describe('TaxiController.quote — only your own price', () => {
  it('passes the session uuid and the stop, never a uuid from the query', async () => {
    const { controller, taxiService } = build();
    await controller.quote(PLAYER, { stopId: 'centro', uuid: OTHER } as any);
    expect(taxiService.quote).toHaveBeenCalledWith(PLAYER, 'centro', undefined);
  });

  it('passes the origin stop of a Consulta quote', async () => {
    const { controller, taxiService } = build();
    await controller.quote(PLAYER, {
      stopId: 'centro',
      originStopId: 'spawn',
    } as any);
    expect(taxiService.quote).toHaveBeenCalledWith(PLAYER, 'centro', 'spawn');
  });
});

describe('TaxiController.myStatus — only your own player', () => {
  it('passes the session uuid and nothing else', async () => {
    const { controller, taxiService } = build();
    await controller.myStatus(PLAYER);
    expect(taxiService.myStatus).toHaveBeenCalledWith(PLAYER);
  });

  it('takes no query or body parameter, so another player cannot be read', () => {
    expect(TaxiController.prototype.myStatus.length).toBe(1);
  });

  it('a session without a linked account is refused before the handler runs', () => {
    // The only argument is @CurrentMcUuid(), which throws 403 with no mcUuid. Taxi is
    // reachable only with a linked account, so quote and status share that refusal.
    for (const route of ['myStatus', 'quote'] as const) {
      const meta = Reflect.getMetadata(
        '__routeArguments__',
        TaxiController,
        route,
      ) as Record<string, { factory: (d: unknown, c: unknown) => string }>;
      const factory = Object.values(meta).find(
        (entry) => typeof entry.factory === 'function',
      )!.factory;
      const ctx = {
        switchToHttp: () => ({ getRequest: () => ({ user: {} }) }),
      };
      expect(() => factory(undefined, ctx)).toThrow(/vinculada/);
    }
  });
});
