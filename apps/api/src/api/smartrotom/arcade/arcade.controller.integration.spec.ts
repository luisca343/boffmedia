import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  INestApplication,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { ArcadeController } from './arcade.controller';
import { ArcadeFacadeService } from './arcade.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';

const MOCK_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const SERVER_UUID = '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365';

/**
 * Stands in for the global JwtAuthGuard: a route that is not @Public() (so, one marked
 * @RequireSession()) needs a principal on the request, otherwise 401. The other guards in this
 * suite stay stubbed; this one is what makes the "401 without a session" case meaningful.
 */
@Injectable()
class SessionRequiredGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    if (!context.switchToHttp().getRequest().user) {
      throw new UnauthorizedException();
    }
    return true;
  }
}

const mockFacade: jest.Mocked<Partial<ArcadeFacadeService>> = {
  getRewardsBanner: jest.fn(),
  getUserStreak: jest.fn(),
  claimDailyReward: jest.fn(),
  getStreakStats: jest.fn(),
  resetUserStreak: jest.fn(),
  getUserInventory: jest.fn(),
  getDeliveries: jest.fn(),
  getInventoryStats: jest.fn(),
  getUserItem: jest.fn(),
  addItemToInventory: jest.fn(),
  consumeInventoryItem: jest.fn(),
  markItemAsUsed: jest.fn(),
  openLootbox: jest.fn(),
  giveLootbox: jest.fn(),
  getLootboxConfig: jest.fn(),
  getCompleteUserData: jest.fn(),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

describe('ArcadeController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ArcadeController],
      providers: [
        { provide: ArcadeFacadeService, useValue: mockFacade },
        { provide: Reflector, useValue: new Reflector() },
        { provide: APP_GUARD, useClass: SessionRequiredGuard },
      ],
    })
      // Guards are stubbed: this suite is about validation and error
      // shape, not about who may call the route.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(GameOrUserAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();

    // These routes are not public: the identity that would otherwise come from

    // the URL or the body is taken from the authenticated principal.

    // This suite covers the ValidationPipe and the exception filter, so it

    // runs as a signed-in caller.

    app.use((req: any, _res: any, next: any) => {
      // `x-test-anonymous` simulates a request with no session.
      if (req.headers['x-test-anonymous']) return next();
      req.user = {
        userId: 1,

        username: 'tester',

        roles: ['BOFF_ADMIN', 'WINGULL2_ADMIN'],

        mcUuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      };

      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as any));
    app.useGlobalInterceptors(new ResponseInterceptor(new Reflector()));
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => jest.clearAllMocks());

  // ==================== GET /smartrotom/arcade ====================

  // ── GET /smartrotom/arcade ─────────────────────────────────────────────
  describe('GET /smartrotom/arcade', () => {
    it('returns 200', async () => {
      const res = await request(app.getHttpServer()).get('/smartrotom/arcade');
      expect(res.status).toBe(200);
    });
  });

  // ==================== GET /smartrotom/arcade/banner ====================

  // ── GET /smartrotom/arcade/banner ──────────────────────────────────────
  describe('GET /smartrotom/arcade/banner', () => {
    it('returns 200 and delegates to facade.getRewardsBanner', async () => {
      (mockFacade.getRewardsBanner! as jest.Mock).mockResolvedValue({
        name: 'Test Banner',
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/arcade/banner',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getRewardsBanner).toHaveBeenCalled();
    });
  });

  // ==================== GET /smartrotom/arcade/streak/:uuid ====================

  // ── GET /smartrotom/arcade/streak/:uuid ────────────────────────────────
  describe('GET /smartrotom/arcade/streak/:uuid', () => {
    it('returns 200 and delegates to facade.getUserStreak', async () => {
      (mockFacade.getUserStreak! as jest.Mock).mockReturnValue({
        streak: 5,
      } as any);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/arcade/streak/${MOCK_UUID}`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getUserStreak).toHaveBeenCalledWith(MOCK_UUID);
    });
  });

  // ==================== POST /smartrotom/arcade/streak/claim ====================

  // ── POST /smartrotom/arcade/streak/claim ───────────────────────────────
  describe('POST /smartrotom/arcade/streak/claim', () => {
    it('accepts {uuid, server}, claims for the session uuid and answers 2xx', async () => {
      (mockFacade.claimDailyReward! as jest.Mock).mockResolvedValue({
        streak: { streak: 1 },
        reward: { day: 1, type: 'box', amount: 1, description: 'trainer_box' },
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/streak/claim')
        .send({ uuid: MOCK_UUID, server: SERVER_UUID });

      expect(res.status).toBeGreaterThanOrEqual(200);
      expect(res.status).toBeLessThan(300);
      expect(mockFacade.claimDailyReward).toHaveBeenCalledWith(MOCK_UUID);
    });

    it('a second claim answers 409 and the envelope carries ARCADE_STREAK_ALREADY_CLAIMED', async () => {
      (mockFacade.claimDailyReward! as jest.Mock).mockRejectedValue(
        new ConflictException({
          message: 'Daily reward already claimed today',
          code: 'ARCADE_STREAK_ALREADY_CLAIMED',
          userMessage: 'Ya has reclamado la recompensa de hoy.',
        }),
      );

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/streak/claim')
        .send({ uuid: MOCK_UUID, server: SERVER_UUID });

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        statusCode: 409,
        code: 'ARCADE_STREAK_ALREADY_CLAIMED',
      });
    });

    it('returns 401 without a session and never reaches the facade', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/streak/claim')
        .set('x-test-anonymous', '1')
        .send({ uuid: MOCK_UUID, server: SERVER_UUID });

      expect(res.status).toBe(401);
      expect(mockFacade.claimDailyReward).not.toHaveBeenCalled();
    });

    it('returns 400 when uuid is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/streak/claim')
        .send({});

      expect(res.status).toBe(400);
    });
  });

  // ==================== GET /smartrotom/arcade/streak/:uuid/stats ====================

  // ── GET /smartrotom/arcade/streak/:uuid/stats ──────────────────────────
  describe('GET /smartrotom/arcade/streak/:uuid/stats', () => {
    it('returns 200 and delegates to facade.getStreakStats', async () => {
      (mockFacade.getStreakStats! as jest.Mock).mockResolvedValue({
        streak: 3,
      } as any);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/arcade/streak/${MOCK_UUID}/stats`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getStreakStats).toHaveBeenCalledWith(MOCK_UUID);
    });
  });

  // ==================== POST /smartrotom/arcade/streak/reset ====================

  // ── POST /smartrotom/arcade/streak/reset ───────────────────────────────
  describe('POST /smartrotom/arcade/streak/reset', () => {
    it('returns 201 and resets the SESSION uuid (the path carries none)', async () => {
      (mockFacade.resetUserStreak! as jest.Mock).mockResolvedValue(undefined);

      const res = await request(app.getHttpServer()).post(
        '/smartrotom/arcade/streak/reset',
      );

      expect(res.status).toBe(201);
      expect(mockFacade.resetUserStreak).toHaveBeenCalledWith(MOCK_UUID);
    });

    it('returns 401 without a session', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/streak/reset')
        .set('x-test-anonymous', '1');

      expect(res.status).toBe(401);
      expect(mockFacade.resetUserStreak).not.toHaveBeenCalled();
    });
  });

  // ── GET /smartrotom/arcade/deliveries ──────────────────────────────────
  describe('GET /smartrotom/arcade/deliveries', () => {
    it('returns 200 and calls the facade with the SESSION uuid, page and limit', async () => {
      (mockFacade.getDeliveries! as jest.Mock).mockResolvedValue({
        items: [],
        total: 0,
        page: 2,
        limit: 10,
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/arcade/deliveries?page=2&limit=10',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getDeliveries).toHaveBeenCalledWith(MOCK_UUID, 2, 10);
    });

    it('defaults to page 1 and limit 20', async () => {
      (mockFacade.getDeliveries! as jest.Mock).mockResolvedValue({
        items: [],
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/arcade/deliveries',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getDeliveries).toHaveBeenCalledWith(MOCK_UUID, 1, 20);
    });

    it('returns 401 without a session', async () => {
      const res = await request(app.getHttpServer())
        .get('/smartrotom/arcade/deliveries')
        .set('x-test-anonymous', '1');

      expect(res.status).toBe(401);
      expect(mockFacade.getDeliveries).not.toHaveBeenCalled();
    });

    it.each(['limit=51', 'page=0', 'limit=0', 'page=abc'])(
      'returns 400 for %s',
      async (qs) => {
        const res = await request(app.getHttpServer()).get(
          `/smartrotom/arcade/deliveries?${qs}`,
        );

        expect(res.status).toBe(400);
        expect(mockFacade.getDeliveries).not.toHaveBeenCalled();
      },
    );
  });

  // ==================== GET /smartrotom/arcade/inventory/:uuid ====================

  // ── GET /smartrotom/arcade/inventory/:uuid ─────────────────────────────
  describe('GET /smartrotom/arcade/inventory/:uuid', () => {
    it('returns 200 and delegates to facade.getUserInventory', async () => {
      (mockFacade.getUserInventory! as jest.Mock).mockResolvedValue({
        items: [],
      } as any);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/arcade/inventory/${MOCK_UUID}`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getUserInventory).toHaveBeenCalledWith(MOCK_UUID);
    });
  });

  // ==================== GET /smartrotom/arcade/inventory/:uuid/stats ====================

  // ── GET /smartrotom/arcade/inventory/:uuid/stats ───────────────────────
  describe('GET /smartrotom/arcade/inventory/:uuid/stats', () => {
    it('returns 200 and delegates to facade.getInventoryStats', async () => {
      (mockFacade.getInventoryStats! as jest.Mock).mockResolvedValue({
        totalItems: 10,
        itemsByType: {},
        itemsByRarity: {},
      });

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/arcade/inventory/${MOCK_UUID}/stats`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getInventoryStats).toHaveBeenCalledWith(MOCK_UUID);
    });
  });

  // ==================== GET /smartrotom/arcade/inventory/:uuid/item/:itemId ====================

  // ── GET /smartrotom/arcade/inventory/:uuid/item/:itemId ────────────────
  describe('GET /smartrotom/arcade/inventory/:uuid/item/:itemId', () => {
    it('returns 200 and delegates to facade.getUserItem', async () => {
      (mockFacade.getUserItem! as jest.Mock).mockResolvedValue({
        itemId: 'potion_heal',
      } as any);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/arcade/inventory/${MOCK_UUID}/item/potion_heal`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getUserItem).toHaveBeenCalledWith(
        MOCK_UUID,
        'potion_heal',
      );
    });
  });

  // ==================== POST /smartrotom/arcade/inventory/add ====================

  // ── POST /smartrotom/arcade/inventory/add ──────────────────────────────
  describe('POST /smartrotom/arcade/inventory/add', () => {
    it('returns 201 and delegates to facade.addItemToInventory', async () => {
      (mockFacade.addItemToInventory! as jest.Mock).mockResolvedValue({
        id: 1,
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/inventory/add')
        .send({
          uuid: MOCK_UUID,
          itemId: 'pixelmon:master_ball',
          itemType: 'ITEM',
          name: 'Master Ball',
        });

      expect(res.status).toBe(201);
      expect(mockFacade.addItemToInventory).toHaveBeenCalled();
    });

    it('returns 400 when itemId is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/inventory/add')
        .send({ uuid: MOCK_UUID, itemType: 'ITEM', name: 'Master Ball' });

      expect(res.status).toBe(400);
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/inventory/add')
        .send({
          uuid: MOCK_UUID,
          itemId: 'pixelmon:master_ball',
          itemType: 'ITEM',
        });

      expect(res.status).toBe(400);
    });
  });

  // ==================== POST /smartrotom/arcade/inventory/consume ====================

  // ── POST /smartrotom/arcade/inventory/consume ──────────────────────────
  describe('POST /smartrotom/arcade/inventory/consume', () => {
    it('returns 201 and delegates to facade.consumeInventoryItem', async () => {
      (mockFacade.consumeInventoryItem! as jest.Mock).mockResolvedValue({
        item: null,
        consumed: 1,
      });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/inventory/consume')
        .send({ uuid: MOCK_UUID, itemId: 'trainer_box' });

      expect(res.status).toBe(201);
      expect(mockFacade.consumeInventoryItem).toHaveBeenCalledWith(
        MOCK_UUID,
        'trainer_box',
        1,
      );
    });

    it('returns 400 when itemId is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/inventory/consume')
        .send({ uuid: MOCK_UUID });

      expect(res.status).toBe(400);
    });
  });

  // ==================== POST /smartrotom/arcade/inventory/:uuid/item/:itemId/use ====================

  // ── POST /smartrotom/arcade/inventory/:uuid/item/:itemId/use ───────────
  describe('POST /smartrotom/arcade/inventory/:uuid/item/:itemId/use', () => {
    it('returns 201 and delegates to facade.markItemAsUsed', async () => {
      (mockFacade.markItemAsUsed! as jest.Mock).mockResolvedValue({
        id: 1,
      } as any);

      const res = await request(app.getHttpServer()).post(
        `/smartrotom/arcade/inventory/${MOCK_UUID}/item/potion_heal/use`,
      );

      expect(res.status).toBe(201);
      expect(mockFacade.markItemAsUsed).toHaveBeenCalledWith(
        MOCK_UUID,
        'potion_heal',
      );
    });
  });

  // ==================== POST /smartrotom/arcade/lootbox/open ====================

  // ── POST /smartrotom/arcade/lootbox/open ───────────────────────────────
  describe('POST /smartrotom/arcade/lootbox/open', () => {
    it('returns 201 and delegates to facade.openLootbox', async () => {
      (mockFacade.openLootbox! as jest.Mock).mockResolvedValue({
        item: { id: 'master_ball' },
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/open')
        .send({ uuid: MOCK_UUID, boxId: 'trainer_box' });

      expect(res.status).toBe(201);
      expect(mockFacade.openLootbox).toHaveBeenCalledWith(
        MOCK_UUID,
        'trainer_box',
      );
    });

    it('accepts {uuid, boxId, server} and answers 2xx', async () => {
      (mockFacade.openLootbox! as jest.Mock).mockResolvedValue({
        item: { id: 'master_ball' },
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/open')
        .send({ uuid: MOCK_UUID, boxId: 'trainer_box', server: SERVER_UUID });

      expect(res.status).toBeGreaterThanOrEqual(200);
      expect(res.status).toBeLessThan(300);
    });

    it('keeps the facade 404 (unknown box) and 409 (none owned) with no code', async () => {
      (mockFacade.openLootbox! as jest.Mock).mockRejectedValueOnce(
        new NotFoundException('Lootbox not found'),
      );
      const notFound = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/open')
        .send({ uuid: MOCK_UUID, boxId: 'nope' });
      expect(notFound.status).toBe(404);
      expect(notFound.body.code).toBeUndefined();

      (mockFacade.openLootbox! as jest.Mock).mockRejectedValueOnce(
        new ConflictException('No boxes available'),
      );
      const conflict = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/open')
        .send({ uuid: MOCK_UUID, boxId: 'trainer_box' });
      expect(conflict.status).toBe(409);
      expect(conflict.body.code).toBeUndefined();
    });

    it('returns 400 when boxId is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/open')
        .send({ uuid: MOCK_UUID });

      expect(res.status).toBe(400);
    });
  });

  // ==================== POST /smartrotom/arcade/lootbox/give ====================

  // ── POST /smartrotom/arcade/lootbox/give ───────────────────────────────
  describe('POST /smartrotom/arcade/lootbox/give', () => {
    it('returns 201 and delegates to facade.giveLootbox', async () => {
      (mockFacade.giveLootbox! as jest.Mock).mockResolvedValue(undefined);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/give')
        .send({ uuid: MOCK_UUID, lootboxType: 'trainer_box' });

      expect(res.status).toBe(201);
      expect(mockFacade.giveLootbox).toHaveBeenCalledWith(
        MOCK_UUID,
        'trainer_box',
        1,
      );
    });

    it('returns 400 when lootboxType is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/arcade/lootbox/give')
        .send({ uuid: MOCK_UUID });

      expect(res.status).toBe(400);
    });
  });

  // ==================== GET /smartrotom/arcade/lootbox/config ====================

  // ── GET /smartrotom/arcade/lootbox/config ──────────────────────────────
  describe('GET /smartrotom/arcade/lootbox/config', () => {
    it('returns 200 and delegates to facade.getLootboxConfig', async () => {
      (mockFacade.getLootboxConfig! as jest.Mock).mockResolvedValue({
        boxes: [],
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/arcade/lootbox/config',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getLootboxConfig).toHaveBeenCalled();
    });
  });

  // ==================== POST /smartrotom/arcade/claim-items ====================

  // ── POST /smartrotom/arcade/claim-items ────────────────────────────────
  // POST /arcade/claim-items removed — arcade delivery now goes through MCEF
  // (darCaja -> mod -> POST /smartrotom/caja/claim). See caja.controller spec.

  // ==================== GET /smartrotom/arcade/user/:uuid/complete-data ====================

  // ── GET /smartrotom/arcade/user/:uuid/complete-data ────────────────────
  describe('GET /smartrotom/arcade/user/:uuid/complete-data', () => {
    it('returns 200 and delegates to facade.getCompleteUserData', async () => {
      (mockFacade.getCompleteUserData! as jest.Mock).mockResolvedValue({
        streak: {} as any,
        inventory: {} as any,
        inventoryStats: { totalItems: 0, itemsByType: {}, itemsByRarity: {} },
      });

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/arcade/user/${MOCK_UUID}/complete-data`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getCompleteUserData).toHaveBeenCalledWith(MOCK_UUID);
    });
  });
});
