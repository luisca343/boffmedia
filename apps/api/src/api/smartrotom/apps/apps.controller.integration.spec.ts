import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { AppsController } from './apps.controller';
import { AppsFacadeService } from './apps.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockFacade = {
  getApps: jest.fn(),
  getActiveApps: jest.fn(),
  getInactiveApps: jest.fn(),
  getApp: jest.fn(),
  createApp: jest.fn(),
  updateApp: jest.fn(),
  deleteApp: jest.fn(),
  activateApp: jest.fn(),
  deactivateApp: jest.fn(),
  getAppsForPlayer: jest.fn(),
  addAppToPlayer: jest.fn(),
  removeAppFromPlayer: jest.fn(),
  orderApps: jest.fn(),
};

const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const mockApp = { id: 1, name: 'ChatApp', url: 'chatapp', active: true };

describe('AppsController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  const SELF_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
  const OTHER_UUID = 'b1d2c3e4-5f60-4a7b-8c9d-0e1f2a3b4c5d';
  const ADMIN_PRINCIPAL = {
    userId: 1,
    username: 'tester',
    roles: ['BOFF_ADMIN', 'WINGULL2_ADMIN'],
    mcUuid: SELF_UUID,
  };
  let principal: Record<string, unknown> = { ...ADMIN_PRINCIPAL };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppsController],
      providers: [
        { provide: AppsFacadeService, useValue: mockFacade },
        { provide: Logger, useValue: mockLogger },
        ResponseInterceptor,
        Reflector,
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

    app = moduleRef.createNestApplication();

    // These routes are not public: the identity that would otherwise come from

    // the URL or the body is taken from the authenticated principal.

    // This suite covers the ValidationPipe and the exception filter, so it

    // runs as a signed-in caller; the guards themselves are unit-tested.

    // Mutable so a test can run as a non-admin: `adminTargetUuid` is enforced in
    // the handler, not in a guard, so overriding RolesGuard does not cover it.
    app.use((req: any, _res: any, next: any) => {
      req.user = { ...principal };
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
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    principal = { ...ADMIN_PRINCIPAL };
  });

  // ── GET /smartrotom/apps ─────────────────────────────────────────────────

  describe('GET /smartrotom/apps', () => {
    it('returns 200 and delegates to facade.getApps', async () => {
      mockFacade.getApps.mockResolvedValue([mockApp]);

      const res = await request(app.getHttpServer()).get('/smartrotom/apps');

      expect(res.status).toBe(200);
      expect(mockFacade.getApps).toHaveBeenCalledTimes(1);
    });
  });

  // ── GET /smartrotom/apps/:id ─────────────────────────────────────────────

  describe('GET /smartrotom/apps/:id', () => {
    it('returns 200 and passes numeric id to facade.getApp', async () => {
      mockFacade.getApp.mockResolvedValue(mockApp);

      const res = await request(app.getHttpServer()).get('/smartrotom/apps/1');

      expect(res.status).toBe(200);
      expect(mockFacade.getApp).toHaveBeenCalledWith(1);
    });
  });

  // ── GET /smartrotom/apps/active ─────────────────────────────────────────

  describe('GET /smartrotom/apps/active', () => {
    it('returns 200 and delegates to facade.getActiveApps', async () => {
      mockFacade.getActiveApps.mockResolvedValue([mockApp]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/apps/active',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getActiveApps).toHaveBeenCalledTimes(1);
    });
  });

  // ── GET /smartrotom/apps/inactive ────────────────────────────────────────

  describe('GET /smartrotom/apps/inactive', () => {
    it('returns 200 and delegates to facade.getInactiveApps', async () => {
      mockFacade.getInactiveApps.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/apps/inactive',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getInactiveApps).toHaveBeenCalledTimes(1);
    });
  });

  // ── POST /smartrotom/apps — CreateAppDto ─────────────────────────────────

  describe('POST /smartrotom/apps — CreateAppDto validation', () => {
    it('returns 400 when name is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps')
        .send({ url: 'test-app' });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        error: expect.any(String),
        message: expect.any(String),
        timestamp: expect.any(String),
        path: '/smartrotom/apps',
      });
    });

    it('returns 400 when name exceeds 32 characters', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps')
        .send({ name: 'a'.repeat(33) });

      expect(res.status).toBe(400);
    });

    it('returns 400 when unknown field is present (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps')
        .send({ name: 'TestApp', hackerField: 'x' });

      expect(res.status).toBe(400);
    });

    it('calls facade.createApp when body is valid', async () => {
      mockFacade.createApp.mockResolvedValue({
        id: 2,
        name: 'TestApp',
        url: 'testapp',
        active: true,
      });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps')
        .send({ name: 'TestApp', url: 'testapp' });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.createApp).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'TestApp', url: 'testapp' }),
      );
    });
  });

  // ── PATCH /smartrotom/apps/:id ───────────────────────────────────────────

  describe('PATCH /smartrotom/apps/:id', () => {
    it('returns 200 and calls facade.updateApp with numeric id', async () => {
      mockFacade.updateApp.mockResolvedValue({ ...mockApp, name: 'Updated' });

      const res = await request(app.getHttpServer())
        .patch('/smartrotom/apps/1')
        .send({ name: 'Updated' });

      expect(res.status).toBe(200);
      expect(mockFacade.updateApp).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ name: 'Updated' }),
      );
    });

    it('returns 400 when unknown field is present (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .patch('/smartrotom/apps/1')
        .send({ hackerField: 'x' });

      expect(res.status).toBe(400);
    });
  });

  // ── DELETE /smartrotom/apps/:id ──────────────────────────────────────────

  describe('DELETE /smartrotom/apps/:id', () => {
    it('returns 200 and calls facade.deleteApp with numeric id', async () => {
      mockFacade.deleteApp.mockResolvedValue({
        success: true,
        message: 'Deleted',
      });

      const res = await request(app.getHttpServer()).delete(
        '/smartrotom/apps/5',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.deleteApp).toHaveBeenCalledWith(5);
    });
  });

  // ── PATCH /smartrotom/apps/:id/activate ──────────────────────────────────

  describe('PATCH /smartrotom/apps/:id/activate', () => {
    it('returns 200 and calls facade.activateApp with numeric id', async () => {
      mockFacade.activateApp.mockResolvedValue({ ...mockApp, active: true });

      const res = await request(app.getHttpServer()).patch(
        '/smartrotom/apps/2/activate',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.activateApp).toHaveBeenCalledWith(2);
    });
  });

  // ── PATCH /smartrotom/apps/:id/deactivate ────────────────────────────────

  describe('PATCH /smartrotom/apps/:id/deactivate', () => {
    it('returns 200 and calls facade.deactivateApp with numeric id', async () => {
      mockFacade.deactivateApp.mockResolvedValue({ ...mockApp, active: false });

      const res = await request(app.getHttpServer()).patch(
        '/smartrotom/apps/2/deactivate',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.deactivateApp).toHaveBeenCalledWith(2);
    });
  });

  // ── POST /smartrotom/apps/player — GetPlayerAppsDto ──────────────────────

  describe('POST /smartrotom/apps/player', () => {
    it("with no body it lists the CALLER's apps", async () => {
      (mockFacade.getAppsForPlayer as jest.Mock).mockResolvedValue([]);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player')
        .send({});

      expect(res.status).toBe(201);
      // The owner defaults to the principal, never to anything in the request.
      expect(mockFacade.getAppsForPlayer).toHaveBeenCalledWith(SELF_UUID);
    });

    it('lets an ADMIN list another player’s dock via the body uuid', async () => {
      (mockFacade.getAppsForPlayer as jest.Mock).mockResolvedValue([]);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player')
        .send({ uuid: OTHER_UUID });

      expect(res.status).toBe(201);
      expect(mockFacade.getAppsForPlayer).toHaveBeenCalledWith(OTHER_UUID);
    });

    it('403s a NON-admin that names another player, rather than silently using their own dock', async () => {
      principal = { ...ADMIN_PRINCIPAL, roles: ['WINGULL2_GOBIERNO'] };

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player')
        .send({ uuid: OTHER_UUID });

      expect(res.status).toBe(403);
      expect(mockFacade.getAppsForPlayer).not.toHaveBeenCalled();
    });
  });

  // ── POST /smartrotom/apps/player/add — PlayerAppDto ──────────────────────

  describe('POST /smartrotom/apps/player/add — PlayerAppDto validation', () => {
    it('returns 400 when id is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/add')
        .send({ uuid: VALID_UUID });

      expect(res.status).toBe(400);
    });

    it('returns 400 when id is 0 (Min(1) violated)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/add')
        .send({ uuid: VALID_UUID, id: 0 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when uuid is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/add')
        .send({ uuid: 'invalid', id: 1 });

      expect(res.status).toBe(400);
    });

    it('calls facade.addAppToPlayer when body is valid', async () => {
      mockFacade.addAppToPlayer.mockResolvedValue({ success: true });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/add')
        .send({ id: 1 });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.addAppToPlayer).toHaveBeenCalledWith(SELF_UUID, 1);
    });

    it('adds to the NAMED player when an admin sends a uuid', async () => {
      mockFacade.addAppToPlayer.mockResolvedValue({ success: true });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/add')
        .send({ id: 1, uuid: OTHER_UUID });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.addAppToPlayer).toHaveBeenCalledWith(OTHER_UUID, 1);
    });

    it('403s a non-admin naming another player', async () => {
      principal = { ...ADMIN_PRINCIPAL, roles: ['WINGULL2_GOBIERNO'] };

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/add')
        .send({ id: 1, uuid: OTHER_UUID });

      expect(res.status).toBe(403);
      expect(mockFacade.addAppToPlayer).not.toHaveBeenCalled();
    });
  });

  // ── POST /smartrotom/apps/player/remove — PlayerAppDto ───────────────────

  describe('POST /smartrotom/apps/player/remove — PlayerAppDto validation', () => {
    it('returns 400 when body is empty', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/remove')
        .send({});

      expect(res.status).toBe(400);
    });

    it('calls facade.removeAppFromPlayer when body is valid', async () => {
      mockFacade.removeAppFromPlayer.mockResolvedValue({ success: true });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/player/remove')
        .send({ id: 3 });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.removeAppFromPlayer).toHaveBeenCalledWith(
        '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
        3,
      );
    });
  });

  // ── POST /smartrotom/apps/order — OrderAppDto ────────────────────────────

  describe('POST /smartrotom/apps/order — OrderAppDto validation', () => {
    it('returns 400 when order array is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/order')
        .send({ uuid: VALID_UUID });

      expect(res.status).toBe(400);
    });

    it('returns 400 when uuid is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/order')
        .send({ uuid: 'bad-uuid', order: [{ id: 1, order: 1 }] });

      expect(res.status).toBe(400);
    });

    it('calls facade.orderApps when body is valid', async () => {
      mockFacade.orderApps.mockResolvedValue({ success: true });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps/order')
        .send({
          order: [
            { id: 1, order: 1 },
            { id: 2, order: 2 },
          ],
        });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.orderApps).toHaveBeenCalledWith(
        expect.arrayContaining([expect.objectContaining({ id: 1, order: 1 })]),
        '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      );
    });
  });

  // ── GlobalExceptionFilter — error shape contract ─────────────────────────

  describe('GlobalExceptionFilter — error shape contract', () => {
    it('all error responses include statusCode, error, message, timestamp, path', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/apps')
        .send({});

      expect(res.body).toHaveProperty('statusCode', 400);
      expect(res.body).toHaveProperty('error');
      expect(res.body).toHaveProperty('message');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).toHaveProperty('path');
    });
  });
});
