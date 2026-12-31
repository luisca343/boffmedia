import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');

const SERVER_TOKEN = 'teras-server-token-for-tests';
const JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';
const PLAYER_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

const mockEnv = {
  TERAS_API_TOKEN: SERVER_TOKEN as string | undefined,
  JWT_SECRET,
};

jest.mock('@/config/env', () => ({
  get env() {
    return mockEnv;
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { Logger } = require('nestjs-pino');
const { AppsController } = require('../apps/apps.controller');
const { AppsFacadeService } = require('../apps/apps.facade.service');
const { MisionesController } = require('./misiones.controller');
const { MisionesPlayerController } =
  require('./misiones-player.controller') as typeof import('./misiones-player.controller');
const { MisionesFacadeService } =
  require('./misiones.facade.service') as typeof import('./misiones.facade.service');
const { JwtStrategy } =
  require('@api/auth/jwt.strategy') as typeof import('@api/auth/jwt.strategy');
const { JwtAuthGuard } =
  require('@api/auth/jwt-auth.guard') as typeof import('@api/auth/jwt-auth.guard');
const { BoffMediaUsersFacadeService } =
  require('@api/boffmedia/users/users.facade.service') as typeof import('@api/boffmedia/users/users.facade.service');
const { ResponseInterceptor } =
  require('@api/_utils/interceptors/response.interceptor') as typeof import('@api/_utils/interceptors/response.interceptor');
const { GlobalExceptionFilter } =
  require('@/common/filters/global-exception.filter') as typeof import('@/common/filters/global-exception.filter');
/* eslint-enable @typescript-eslint/no-require-imports */

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const facade = {
  getQuestsForUser: jest.fn(),
  getAllQuests: jest.fn().mockResolvedValue({ quests: [] }),
};

const ME = '/smartrotom/misiones/me';
const USER = '/smartrotom/misiones/user';

/**
 * "Player A cannot read player B's quests", as behaviour. The real global
 * `JwtAuthGuard` (APP_GUARD, as in app.module), the real `GameOrUserAuthGuard`,
 * a real passport JWT strategy and a real `Reflector` run; only the facade is
 * fake, and its arguments are the assertion: whose uuid reached the service.
 */
describe('MisionesPlayerController — ownership', () => {
  let app: INestApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule,
        JwtModule.register({
          secret: JWT_SECRET,
          signOptions: { expiresIn: '1h' },
        }),
      ],
      controllers: [
        MisionesPlayerController,
        MisionesController,
        AppsController,
      ],
      providers: [
        { provide: Logger, useValue: mockLogger },
        { provide: AppsFacadeService, useValue: { getApps: async () => [] } },
        { provide: MisionesFacadeService, useValue: facade },
        {
          provide: BoffMediaUsersFacadeService,
          useValue: { getUserById: jest.fn().mockResolvedValue({ id: 1 }) },
        },
        {
          provide: BoffMediaUsersRepository,
          useValue: { getSessionVersion: jest.fn().mockResolvedValue(0) },
        },
        JwtStrategy,
        ResponseInterceptor,
        Reflector,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    jwt = moduleRef.get(JwtService);
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as never));
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.TERAS_API_TOKEN = SERVER_TOKEN;
    facade.getQuestsForUser.mockResolvedValue({ quests: [] });
  });

  const sessionToken = (mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid });

  it.each([
    'apps',
    'apps/active',
    'apps/inactive',
    'apps/42',
    'misiones?force=1',
    'misiones/npcs',
    'misiones/npcs/42',
    'misiones/npcs/quest/42',
    'misiones/cache/status',
    'misiones/health',
    'misiones/validate/user/' + PLAYER_B,
  ])('protects %s', async (path) => {
    const read = () => request(app.getHttpServer()).get('/smartrotom/' + path);
    await read().expect(401);
    await read()
      .set('Authorization', 'Bearer ' + sessionToken(PLAYER_A))
      .expect(403);
  });

  it.each(['apps', 'misiones'])(
    'keeps the %s admin catalogue usable',
    async (path) => {
      const token = jwt.sign({
        sub: 1,
        username: 'admin',
        roles: ['WINGULL2_ADMIN'],
        mcUuid: PLAYER_A,
      });
      await request(app.getHttpServer())
        .get('/smartrotom/' + path)
        .set('Authorization', 'Bearer ' + token)
        .expect(200);
    },
  );

  describe('GET /smartrotom/misiones/me', () => {
    it("serves the caller's own quests (200) and takes no uuid from the request", async () => {
      await request(app.getHttpServer())
        .get(`${ME}?uuid=${PLAYER_B}`)
        .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
        .expect(200);

      expect(facade.getQuestsForUser).toHaveBeenCalledWith(PLAYER_A);
    });

    it('rejects a request with no session (401) before the handler runs', async () => {
      await request(app.getHttpServer()).get(ME).expect(401);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });

    it('rejects the mod server token (not a session) with 401', async () => {
      await request(app.getHttpServer())
        .get(ME)
        .set('Authorization', `Bearer ${SERVER_TOKEN}`)
        .expect(401);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });

    it('rejects a signed-in account with no linked player (403)', async () => {
      await request(app.getHttpServer())
        .get(ME)
        .set('Authorization', `Bearer ${sessionToken(undefined)}`)
        .expect(403);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });
  });

  describe('POST /smartrotom/misiones/user', () => {
    it('lets the mod server token read any uuid', async () => {
      await request(app.getHttpServer())
        .post(USER)
        .set('Authorization', `Bearer ${SERVER_TOKEN}`)
        .send({ uuid: PLAYER_B })
        .expect(201);
      expect(facade.getQuestsForUser).toHaveBeenCalledWith(PLAYER_B);
    });

    it('lets a signed-in player read their own uuid', async () => {
      await request(app.getHttpServer())
        .post(USER)
        .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
        .send({ uuid: PLAYER_A })
        .expect(201);
      expect(facade.getQuestsForUser).toHaveBeenCalledWith(PLAYER_A);
    });

    it("refuses a signed-in player naming another player's uuid (403)", async () => {
      await request(app.getHttpServer())
        .post(USER)
        .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
        .send({ uuid: PLAYER_B })
        .expect(403);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });

    it('refuses a JWT with no linked uuid (403)', async () => {
      await request(app.getHttpServer())
        .post(USER)
        .set('Authorization', `Bearer ${sessionToken(undefined)}`)
        .send({ uuid: PLAYER_A })
        .expect(403);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });

    // Without the `server` field the MinecraftMiddleware tripwire answers 403
    // first (B-76); this module does not wire the middleware, so only the 401
    // that follows it is asserted here.
    it('refuses a request with no credential (401, body carries the server field)', async () => {
      await request(app.getHttpServer())
        .post(USER)
        .send({ uuid: PLAYER_A, server: 'world' })
        .expect(401);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });

    it('refuses the server token when TERAS_API_TOKEN is unset (fail closed)', async () => {
      mockEnv.TERAS_API_TOKEN = undefined;
      await request(app.getHttpServer())
        .post(USER)
        .set('Authorization', `Bearer ${SERVER_TOKEN}`)
        .send({ uuid: PLAYER_A })
        .expect(401);
      expect(facade.getQuestsForUser).not.toHaveBeenCalled();
    });
  });
});
