import { appsRequiringRight } from '../apps/app-access';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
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
const { WingullController } =
  require('./wingull.controller') as typeof import('./wingull.controller');
const { WingullFacadeService } =
  require('./wingull.facade.service') as typeof import('./wingull.facade.service');
const { WingullWorldService } =
  require('./services/wingull-world.service') as typeof import('./services/wingull-world.service');
const { JwtStrategy } =
  require('@api/auth/jwt.strategy') as typeof import('@api/auth/jwt.strategy');
const { JwtAuthGuard } =
  require('@api/auth/jwt-auth.guard') as typeof import('@api/auth/jwt-auth.guard');
const { BoffMediaUsersFacadeService } =
  require('@api/boffmedia/users/users.facade.service') as typeof import('@api/boffmedia/users/users.facade.service');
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
  getCurrentBalance: jest.fn(),
  getMoney: jest.fn(),
  getStats: jest.fn(),
  getTeam: jest.fn(),
  getPC: jest.fn(),
  movePokemon: jest.fn(),
  getBattleTeams: jest.fn(),
  updateBattleTeam: jest.fn(),
  updateDex: jest.fn(),
  getQuests: jest.fn(),
  updateBalance: jest.fn(),
  sendMessage: jest.fn(),
  globalchat: jest.fn(),
  givePokemon: jest.fn(),
  updateNPCs: jest.fn(),
};

/** Routes that act on the player named in the body: the mod, or that same player. */
const SELF_OR_SERVER: Array<{
  path: string;
  method: keyof typeof facade;
  body: (uuid: string) => Record<string, unknown>;
}> = [
  {
    path: 'getCurrentBalance',
    method: 'getCurrentBalance',
    body: (uuid) => ({ uuid, amount: 1 }),
  },
  { path: 'money', method: 'getMoney', body: (uuid) => ({ uuid }) },
  { path: 'stats', method: 'getStats', body: (uuid) => ({ uuid }) },
  { path: 'team', method: 'getTeam', body: (uuid) => ({ uuid }) },
  { path: 'pc', method: 'getPC', body: (uuid) => ({ uuid }) },
  {
    path: 'pc/move',
    method: 'movePokemon',
    body: (uuid) => ({ uuid, fromBox: 0, fromSlot: 0, toBox: 0, toSlot: 1 }),
  },
  { path: 'battleteams', method: 'getBattleTeams', body: (uuid) => ({ uuid }) },
  {
    path: 'battleteams/update',
    method: 'updateBattleTeam',
    body: (uuid) => ({ uuid, teamId: 1, slot: 0, pokemon: null }),
  },
  { path: 'updateDex', method: 'updateDex', body: (uuid) => ({ uuid }) },
  { path: 'quests', method: 'getQuests', body: (uuid) => ({ uuid }) },
];

/** Routes no web screen needs, acting on the world or on someone else: the mod only. */
const SERVER_ONLY: Array<{
  path: string;
  method: keyof typeof facade;
  body: (uuid: string) => Record<string, unknown>;
}> = [
  {
    path: 'updateBalance',
    method: 'updateBalance',
    body: (uuid) => ({ uuid, amount: 100 }),
  },
  {
    path: 'message',
    method: 'sendMessage',
    body: (uuid) => ({ uuid, message: 'hola' }),
  },
  {
    path: 'globalchat',
    method: 'globalchat',
    body: (uuid) => ({ uuid, message: 'hola' }),
  },
  {
    path: 'givePokemon',
    method: 'givePokemon',
    body: (uuid) => ({ uuid, pokespec: 'pikachu', sendMessage: false }),
  },
  { path: 'updateNPCs', method: 'updateNPCs', body: () => ({ npcs: [] }) },
];

/**
 * "Player A cannot act on player B through /wingull", as behaviour. Until
 * 2026-12-12 every one of these routes took the uuid from the body and trusted
 * it, so any signed-in user could read or move another player's PC, edit their
 * teams, or set their balance. The real global JwtAuthGuard, the real route
 * guards and a real JWT strategy run; only the facade is fake, and whether it
 * was reached is the assertion.
 */
describe('WingullController — ownership', () => {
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
      controllers: [WingullController],
      providers: [
        { provide: WingullFacadeService, useValue: facade },
        { provide: WingullWorldService, useValue: {} },
        { provide: Logger, useValue: mockLogger },
        {
          provide: BoffMediaUsersFacadeService,
          useValue: { getUserById: jest.fn().mockResolvedValue({ id: 1 }) },
        },
        {
          provide: BoffMediaUsersRepository,
          useValue: { getSessionVersion: jest.fn().mockResolvedValue(0) },
        },
        JwtStrategy,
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

  it.each(['pc', 'pc/move'])(
    'PT-24 gates %s for players but preserves the server',
    async (path) => {
      const rules = appsRequiringRight as Set<string>;
      expect(rules.size).toBe(0);
      rules.add('pc');
      try {
        const route = SELF_OR_SERVER.find((r) => r.path === path)!;
        const call = (token: string) =>
          request(app.getHttpServer())
            .post('/wingull/' + path)
            .set('Authorization', 'Bearer ' + token)
            .send(route.body(PLAYER_A));
        await call(sessionToken(PLAYER_A)).expect(403);
        await call(SERVER_TOKEN).expect(201);
      } finally {
        rules.delete('pc');
      }
    },
  );

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.TERAS_API_TOKEN = SERVER_TOKEN;
    for (const fn of Object.values(facade)) fn.mockResolvedValue({});
  });

  const sessionToken = (mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid });

  describe.each(SELF_OR_SERVER)(
    'POST /wingull/$path',
    ({ path, method, body }) => {
      it('lets a signed-in player act on their own uuid', async () => {
        await request(app.getHttpServer())
          .post(`/wingull/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_A))
          .expect(201);
        expect(facade[method]).toHaveBeenCalled();
      });

      it("refuses a signed-in player naming another player's uuid (403)", async () => {
        await request(app.getHttpServer())
          .post(`/wingull/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_B))
          .expect(403);
        expect(facade[method]).not.toHaveBeenCalled();
      });

      it('refuses a session with no linked player (403)', async () => {
        await request(app.getHttpServer())
          .post(`/wingull/${path}`)
          .set('Authorization', `Bearer ${sessionToken(undefined)}`)
          .send(body(PLAYER_A))
          .expect(403);
        expect(facade[method]).not.toHaveBeenCalled();
      });

      it('lets the mod server token act on any uuid', async () => {
        await request(app.getHttpServer())
          .post(`/wingull/${path}`)
          .set('Authorization', `Bearer ${SERVER_TOKEN}`)
          .send(body(PLAYER_B))
          .expect(201);
        expect(facade[method]).toHaveBeenCalled();
      });
    },
  );

  describe.each(SERVER_ONLY)(
    'POST /wingull/$path (server only)',
    ({ path, method, body }) => {
      it('refuses a signed-in player, even for their own uuid (401)', async () => {
        await request(app.getHttpServer())
          .post(`/wingull/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_A))
          .expect(401);
        expect(facade[method]).not.toHaveBeenCalled();
      });

      it('accepts the mod server token', async () => {
        await request(app.getHttpServer())
          .post(`/wingull/${path}`)
          .set('Authorization', `Bearer ${SERVER_TOKEN}`)
          .send(body(PLAYER_B))
          .expect(201);
        expect(facade[method]).toHaveBeenCalled();
      });
    },
  );
});
