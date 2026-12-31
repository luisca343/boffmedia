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
const { AchievementController } =
  require('./achievement.controller') as typeof import('./achievement.controller');
const { AchievementFacadeService } =
  require('./achievement.facade.service') as typeof import('./achievement.facade.service');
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
  checkUserHasAchievement: jest.fn(),
  processBattleAchievement: jest.fn(),
  createUserReplay: jest.fn(),
  createReplay: jest.fn(),
};

const SELF_OR_SERVER = [
  {
    path: 'check-achievement',
    calls: () => facade.checkUserHasAchievement,
    body: (uuid: string) => ({ uuid, achievementId: 1 }),
  },
  {
    path: 'create-user-replay',
    calls: () => facade.createUserReplay,
    body: (uuid: string) => ({ uuid, replayId: 1 }),
  },
];

/**
 * Before 2026-12-12 these took the uuid from the body and trusted it, so any
 * signed-in player could read or grant another player's achievements. Real
 * guards and JWT strategy; only the facade is fake.
 */
describe('AchievementController — ownership', () => {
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
      controllers: [AchievementController],
      providers: [
        { provide: AchievementFacadeService, useValue: facade },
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

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.TERAS_API_TOKEN = SERVER_TOKEN;
    facade.checkUserHasAchievement.mockResolvedValue({ hasAchievement: false });
    facade.processBattleAchievement.mockResolvedValue({ success: true });
    facade.createUserReplay.mockResolvedValue({ insertId: 1 });
    facade.createReplay.mockResolvedValue({ insertId: 1 });
  });

  const sessionToken = (mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid });

  describe.each(SELF_OR_SERVER)(
    'POST /smartrotom/achievement/$path',
    ({ path, calls, body }) => {
      it('lets a signed-in player act on their own uuid', async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/achievement/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_A))
          .expect(201);
        expect(calls()).toHaveBeenCalled();
      });

      it("refuses a signed-in player naming another player's uuid (403)", async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/achievement/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_B))
          .expect(403);
        expect(calls()).not.toHaveBeenCalled();
      });

      it('refuses a session with no linked player (403)', async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/achievement/${path}`)
          .set('Authorization', `Bearer ${sessionToken(undefined)}`)
          .send(body(PLAYER_A))
          .expect(403);
        expect(calls()).not.toHaveBeenCalled();
      });

      it('lets the mod server token act on any uuid', async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/achievement/${path}`)
          .set('Authorization', `Bearer ${SERVER_TOKEN}`)
          .send(body(PLAYER_B))
          .expect(201);
        expect(calls()).toHaveBeenCalled();
      });
    },
  );

  // The body says who won, so a player's own session is not proof of a victory.
  describe('POST /smartrotom/achievement/battle-achievement', () => {
    const claimVictory = (bearer?: string) => {
      const req = request(app.getHttpServer()).post(
        '/smartrotom/achievement/battle-achievement',
      );
      if (bearer) req.set('Authorization', `Bearer ${bearer}`);
      return req.send({ uuid: PLAYER_A, logro: 'x', victoria: true });
    };

    it('refuses a player claiming their own victory (401)', async () => {
      await claimVictory(sessionToken(PLAYER_A)).expect(401);
      expect(facade.processBattleAchievement).not.toHaveBeenCalled();
    });

    it('refuses a request with no credential (401)', async () => {
      await claimVictory().expect(401);
      expect(facade.processBattleAchievement).not.toHaveBeenCalled();
    });

    it('refuses the server token when the API has none configured (401)', async () => {
      mockEnv.TERAS_API_TOKEN = undefined;
      await claimVictory(SERVER_TOKEN).expect(401);
      expect(facade.processBattleAchievement).not.toHaveBeenCalled();
    });

    it('accepts a victory reported by the game server', async () => {
      await claimVictory(SERVER_TOKEN).expect(201);
      expect(facade.processBattleAchievement).toHaveBeenCalledWith(
        expect.objectContaining({ uuid: PLAYER_A, logro: 'x', victoria: true }),
      );
    });
  });

  // No owner uuid: Battlesim saves the match with the player's own session.
  it('keeps create-replay open to a signed-in player', async () => {
    await request(app.getHttpServer())
      .post('/smartrotom/achievement/create-replay')
      .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
      .send({
        side1: 'Rojo',
        side2: 'Azul',
        team1: '[]',
        team2: '[]',
        replay: '',
        winner: 'Rojo',
      })
      .expect(201);
    expect(facade.createReplay).toHaveBeenCalled();
  });
});
