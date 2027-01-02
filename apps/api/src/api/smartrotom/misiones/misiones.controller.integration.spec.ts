import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { ConfigService } from '@nestjs/config';
import { MisionesController } from './misiones.controller';
import { MisionesPlayerController } from './misiones-player.controller';
import { QuestRepository } from './repositories/quest.repository';
import { QuestCacheService } from './services/quest.cache.service';
import { UserQuestService } from './services/user.quest.service';
import { NPCService } from './services/npc.service';
import { ImageService } from './services/image.service';
import { QuestActionsService } from './services/quest-actions.service';
import { QUEST_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { wingullHttp } from '@/api/_utils/http/wingull-http';
import { MisionesFacadeService } from './misiones.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';

jest.mock('@/api/_utils/http/wingull-http', () => ({
  wingullHttp: { get: jest.fn() },
}));

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockFacade = {
  getAllQuests: jest.fn(),
  getQuestsForUser: jest.fn(),
  refreshQuestCache: jest.fn(),
  getCacheStatus: jest.fn(),
  updateNPCs: jest.fn(),
  getAllNPCs: jest.fn(),
  getNPCById: jest.fn(),
  getNPCsByQuestId: jest.fn(),
  uploadNPCImage: jest.fn(),
  checkNPCRenderExists: jest.fn(),
  checkNPCImageExists: jest.fn(),
  validateUserExists: jest.fn(),
  getSystemHealth: jest.fn(),
};

const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const VALID_IMAGE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ';

describe('MisionesController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MisionesController],
      providers: [
        { provide: MisionesFacadeService, useValue: mockFacade },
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

    app.use((req: any, _res: any, next: any) => {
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
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  // ── GET /smartrotom/misiones ─────────────────────────────────────────────

  describe('GET /smartrotom/misiones', () => {
    it('returns 200 and delegates to facade.getAllQuests', async () => {
      mockFacade.getAllQuests.mockResolvedValue({ quests: [] });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getAllQuests).toHaveBeenCalledTimes(1);
    });

    it('passes force query param to facade', async () => {
      mockFacade.getAllQuests.mockResolvedValue({ quests: [] });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones?force=1',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getAllQuests).toHaveBeenCalledWith(1);
    });
  });

  // ── POST /smartrotom/misiones/cache/refresh ───────────────────────────────

  describe('POST /smartrotom/misiones/cache/refresh', () => {
    it('returns 201 and delegates to facade.refreshQuestCache', async () => {
      mockFacade.refreshQuestCache.mockResolvedValue({ success: true });

      const res = await request(app.getHttpServer()).post(
        '/smartrotom/misiones/cache/refresh',
      );

      expect(res.status).toBe(201);
      expect(mockFacade.refreshQuestCache).toHaveBeenCalledTimes(1);
    });
  });

  // ── GET /smartrotom/misiones/cache/status ─────────────────────────────────

  describe('GET /smartrotom/misiones/cache/status', () => {
    it('returns 200 and delegates to facade.getCacheStatus', async () => {
      mockFacade.getCacheStatus.mockResolvedValue({ cached: true });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/cache/status',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getCacheStatus).toHaveBeenCalledTimes(1);
    });
  });

  // ── POST /smartrotom/misiones/npcs — UpdateNPCsDto ───────────────────────

  describe('POST /smartrotom/misiones/npcs — UpdateNPCsDto validation', () => {
    const VALID_NPCS = { npcs: [{ id: 1, name: 'Professor Oak' }] };

    it('returns 201 and calls facade.updateNPCs when body is valid', async () => {
      mockFacade.updateNPCs.mockResolvedValue({ updated: 1 });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/npcs')
        .send(VALID_NPCS);

      expect(res.status).toBe(201);
      expect(mockFacade.updateNPCs).toHaveBeenCalledWith(
        expect.objectContaining({ npcs: expect.any(Array) }),
      );
    });

    it('returns 400 when npcs array is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/npcs')
        .send({});
      expect(res.status).toBe(400);
    });
  });

  // ── GET /smartrotom/misiones/npcs ────────────────────────────────────────

  describe('GET /smartrotom/misiones/npcs', () => {
    it('returns 200 and delegates to facade.getAllNPCs', async () => {
      mockFacade.getAllNPCs.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/npcs',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getAllNPCs).toHaveBeenCalledTimes(1);
    });
  });

  // ── GET /smartrotom/misiones/npcs/:id ────────────────────────────────────

  describe('GET /smartrotom/misiones/npcs/:id', () => {
    it('returns 200 and delegates to facade.getNPCById with numeric id', async () => {
      mockFacade.getNPCById.mockResolvedValue({ id: 1, name: 'Professor Oak' });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/npcs/1',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getNPCById).toHaveBeenCalledWith(1);
    });
  });

  // ── GET /smartrotom/misiones/npcs/quest/:questId ─────────────────────────

  describe('GET /smartrotom/misiones/npcs/quest/:questId', () => {
    it('returns 200 and delegates to facade.getNPCsByQuestId', async () => {
      mockFacade.getNPCsByQuestId.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/npcs/quest/5',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getNPCsByQuestId).toHaveBeenCalledWith(5);
    });
  });

  // ── POST /smartrotom/misiones/images/upload — UploadNpcImageDto ───────────

  describe('POST /smartrotom/misiones/images/upload — UploadNpcImageDto validation', () => {
    const VALID_UPLOAD = { npcName: 'professor_oak', image: VALID_IMAGE };

    it('returns 201 and calls facade.uploadNPCImage when body is valid', async () => {
      mockFacade.uploadNPCImage.mockResolvedValue({ success: true });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/images/upload')
        .send(VALID_UPLOAD);

      expect(res.status).toBe(201);
      expect(mockFacade.uploadNPCImage).toHaveBeenCalledWith(
        expect.objectContaining({ npcName: 'professor_oak' }),
      );
    });

    it('returns 400 when npcName has invalid characters', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/images/upload')
        .send({ ...VALID_UPLOAD, npcName: 'invalid name!' });
      expect(res.status).toBe(400);
    });

    it('returns 400 when image is not a base64 PNG', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/images/upload')
        .send({ ...VALID_UPLOAD, image: 'not-base64' });
      expect(res.status).toBe(400);
    });
  });

  // ── GET /smartrotom/misiones/images/render/:npcName ──────────────────────

  describe('GET /smartrotom/misiones/images/render/:npcName', () => {
    it('returns 200 and delegates to facade.checkNPCRenderExists', async () => {
      mockFacade.checkNPCRenderExists.mockResolvedValue({ exists: true });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/images/render/professor_oak',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.checkNPCRenderExists).toHaveBeenCalledWith(
        'professor_oak',
      );
    });
  });

  // ── GET /smartrotom/misiones/images/:npcName ─────────────────────────────

  describe('GET /smartrotom/misiones/images/:npcName', () => {
    it('returns 200 and delegates to facade.checkNPCImageExists', async () => {
      mockFacade.checkNPCImageExists.mockResolvedValue({ exists: false });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/images/jessie',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.checkNPCImageExists).toHaveBeenCalledWith('jessie');
    });
  });

  // ── GET /smartrotom/misiones/validate/user/:uuid ──────────────────────────

  describe('GET /smartrotom/misiones/validate/user/:uuid', () => {
    it('returns 200 and returns exists flag', async () => {
      mockFacade.validateUserExists.mockResolvedValue(true);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/misiones/validate/user/${VALID_UUID}`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.validateUserExists).toHaveBeenCalledWith(VALID_UUID);
    });
  });

  // ── GET /smartrotom/misiones/health ──────────────────────────────────────

  describe('GET /smartrotom/misiones/health', () => {
    it('returns 200 and delegates to facade.getSystemHealth', async () => {
      mockFacade.getSystemHealth.mockResolvedValue({ status: 'healthy' });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/misiones/health',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getSystemHealth).toHaveBeenCalledTimes(1);
    });
  });

  // ── GlobalExceptionFilter — error shape contract ─────────────────────────

  describe('GlobalExceptionFilter — error shape contract', () => {
    it('all error responses include statusCode, error, message, timestamp, path', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/npcs')
        .send({});

      expect(res.body).toHaveProperty('statusCode', 400);
      expect(res.body).toHaveProperty('error');
      expect(res.body).toHaveProperty('message');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).toHaveProperty('path');
    });
  });
});

// ── MisionesPlayerController — real facade, services and repository ─────────
// Only the HTTP call to the game server (teras) is faked, so the status a
// player sees when teras is down is the one the repository really produces.

describe('MisionesPlayerController — integration (real services, teras faked)', () => {
  let app: INestApplication;
  const httpGet = wingullHttp.get as jest.Mock;

  const NPC_LOCATION = {
    name: 'Profesor Roble',
    dialogId: 10,
    skin: 'oak',
    x: 120.5,
    y: 64,
    z: -45.5,
    world: 'minecraft:overworld',
    uuid: 'b1a2c3d4',
  };
  it('refuses a missing or blank WINGULL_API', () => {
    for (const value of [undefined, '   ']) {
      const config = new ConfigService();
      jest.spyOn(config, 'get').mockReturnValue(value);
      expect(() => new QuestRepository(config)).toThrow('WINGULL_API');
    }
  });

  const SYSTEM_QUEST = {
    id: 1,
    name: 'Berry Collector',
    logText: 'Collect berries',
    completeText: 'Done',
    repeatable: false,
    type: 1,
    nextQuest: 2,
    category: 'main',
    status: 'AVAILABLE',
    objectives: [{ name: 'Berries', progress: 0, total: 10 }],
    requirements: { available: true },
    dialogId: 10,
    rewards: [],
    completion: 'Npc',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MisionesPlayerController],
      providers: [
        MisionesFacadeService,
        UserQuestService,
        QuestCacheService,
        { provide: QUEST_REPOSITORY_TOKEN, useClass: QuestRepository },
        {
          provide: ConfigService,
          useValue: { get: () => 'http://teras.test' },
        },
        { provide: NPCService, useValue: {} },
        { provide: ImageService, useValue: {} },
        { provide: QuestActionsService, useValue: {} },
        ResponseInterceptor,
        Reflector,
      ],
    })
      .overrideGuard(GameOrUserAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.use((req: any, _res: any, next: any) => {
      req.user = { userId: 1, username: 'tester', mcUuid: VALID_UUID };
      next();
    });
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as any));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    httpGet.mockReset();
    // The cache lives in the QuestCacheService instance: expire it so each
    // test goes back to the (faked) game server.
    (app.get(QuestCacheService) as any).questCache = null;
  });

  it('answers 503 on /me when teras is down', async () => {
    httpGet.mockRejectedValue(new Error('connect ECONNREFUSED'));

    const res = await request(app.getHttpServer()).get(
      '/smartrotom/misiones/me',
    );

    expect(res.status).toBe(503);
    expect(res.body).toHaveProperty('statusCode', 503);
    expect(JSON.stringify(res.body)).not.toContain('ECONNREFUSED');
  });

  it('answers 503 on POST user when only the progress call fails', async () => {
    httpGet.mockImplementation(async (url: string) => {
      if (url.endsWith('/quests/all')) {
        return {
          data: {
            data: { quests: {}, dialogs: {}, categories: {}, npcs: [] },
          },
        };
      }
      throw new Error('timeout of 10000ms exceeded');
    });

    const res = await request(app.getHttpServer())
      .post('/smartrotom/misiones/user')
      .send({ uuid: VALID_UUID });

    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain('timeout of');
  });

  it('carries npcLocations and completion in the /me body', async () => {
    httpGet.mockImplementation(async (url: string) => {
      if (url.endsWith('/quests/all')) {
        return {
          data: {
            data: {
              quests: { '1': SYSTEM_QUEST },
              dialogs: {
                '10': {
                  id: 10,
                  name: 'Intro',
                  text: 'Hola',
                  questId: 1,
                  requirements: {},
                  npcLocations: [NPC_LOCATION],
                },
              },
              categories: { main: { quests: [1] } },
              npcs: [],
            },
          },
        };
      }
      return {
        data: { quests: { '1': { id: 1, status: 'ACTIVE', dialogId: 10 } } },
      };
    });

    const res = await request(app.getHttpServer()).get(
      '/smartrotom/misiones/me',
    );

    expect(res.status).toBe(200);
    const body = res.body.data ?? res.body;
    expect(body.quests[0]).toMatchObject({ id: 1, completion: 'Npc' });
    expect(body.dialogs[0].npcLocations).toEqual([NPC_LOCATION]);
    expect(
      httpGet.mock.calls.some(([u]) =>
        u.endsWith(`/quests/user/${VALID_UUID}`),
      ),
    ).toBe(true);
  });

  describe('POST /smartrotom/misiones/user — GetUserQuestsDto validation', () => {
    it('returns 400 when uuid is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/user')
        .send({});
      expect(res.status).toBe(400);
    });

    it('returns 400 when uuid is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/misiones/user')
        .send({ uuid: 'not-a-uuid' });
      expect(res.status).toBe(400);
    });
  });
});
