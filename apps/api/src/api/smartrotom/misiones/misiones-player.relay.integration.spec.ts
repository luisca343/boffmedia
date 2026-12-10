import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');

const JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';
const PLAYER_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

const mockEnv = {
  TERAS_API_TOKEN: 'teras-server-token-for-tests' as string | undefined,
  JWT_SECRET,
};

jest.mock('@/config/env', () => ({
  get env() {
    return mockEnv;
  },
}));

jest.mock('@/api/_utils/http/wingull-http', () => ({
  wingullHttp: { post: jest.fn(), get: jest.fn() },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { wingullHttp } =
  require('@/api/_utils/http/wingull-http') as typeof import('@/api/_utils/http/wingull-http');
const { MisionesPlayerController } =
  require('./misiones-player.controller') as typeof import('./misiones-player.controller');
const { MisionesFacadeService } =
  require('./misiones.facade.service') as typeof import('./misiones.facade.service');
const { QuestActionsService } =
  require('./services/quest-actions.service') as typeof import('./services/quest-actions.service');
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

const post = wingullHttp.post as jest.Mock;
const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

/**
 * `POST me/:questId/:action` with the real global JwtAuthGuard, a real passport strategy, the real
 * facade and relay service, and only the HTTP call to teras faked: its arguments are the
 * assertion (whose uuid reached teras, on which route).
 */
describe('MisionesPlayerController — quest actions', () => {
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
      controllers: [MisionesPlayerController],
      providers: [
        QuestActionsService,
        {
          provide: ConfigService,
          useValue: { get: () => 'http://teras.test' },
        },
        {
          provide: MisionesFacadeService,
          inject: [QuestActionsService],
          useFactory: (actions: InstanceType<typeof QuestActionsService>) =>
            new MisionesFacadeService(
              {} as never,
              {} as never,
              {} as never,
              {} as never,
              actions,
            ),
        },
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
    post.mockResolvedValue({
      data: { ok: true, questId: 12, status: 'ACTIVE' },
    });
  });

  const session = (mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid });
  const url = (action: string, questId: string | number = 12) =>
    `/smartrotom/misiones/me/${questId}/${action}`;

  it('rejects a request with no session (401) without calling teras', async () => {
    await request(app.getHttpServer()).post(url('accept')).send({}).expect(401);
    expect(post).not.toHaveBeenCalled();
  });

  it('rejects an account with no linked player (403)', async () => {
    await request(app.getHttpServer())
      .post(url('accept'))
      .set('Authorization', `Bearer ${session(undefined)}`)
      .send({})
      .expect(403);
    expect(post).not.toHaveBeenCalled();
  });

  it.each(['start', 'ACCEPT', 'delete'])(
    'rejects the action "%s" with 400 without calling teras',
    async (action) => {
      await request(app.getHttpServer())
        .post(url(action))
        .set('Authorization', `Bearer ${session(PLAYER_A)}`)
        .send({})
        .expect(400);
      expect(post).not.toHaveBeenCalled();
    },
  );

  it('rejects a non-integer quest id with 400', async () => {
    await request(app.getHttpServer())
      .post(url('accept', 'abc'))
      .set('Authorization', `Bearer ${session(PLAYER_A)}`)
      .send({})
      .expect(400);
    expect(post).not.toHaveBeenCalled();
  });

  it('relays with the session uuid only, ignoring any uuid in the body', async () => {
    const res = await request(app.getHttpServer())
      .post(url('accept'))
      .set('Authorization', `Bearer ${session(PLAYER_A)}`)
      .send({ uuid: PLAYER_B, server: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365' })
      .expect(200);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe('http://teras.test/quests/start');
    expect(post.mock.calls[0][1]).toEqual({ uuid: PLAYER_A, questId: 12 });
    expect(JSON.stringify(res.body)).toContain('ACTIVE');
  });

  it('answers MISIONES_PLAYER_OFFLINE (422) when teras says the player is offline', async () => {
    post.mockRejectedValue({
      response: {
        status: 422,
        data: { ok: false, error: 'player_offline', message: 'x' },
      },
    });

    const res = await request(app.getHttpServer())
      .post(url('finish'))
      .set('Authorization', `Bearer ${session(PLAYER_A)}`)
      .send({})
      .expect(422);

    expect(JSON.stringify(res.body)).toContain('MISIONES_PLAYER_OFFLINE');
  });

  it('answers MISIONES_ACTION_REFUSED (409) when teras refuses the change', async () => {
    post.mockRejectedValue({
      response: {
        status: 409,
        data: { ok: false, error: 'already_active', message: 'x' },
      },
    });

    const res = await request(app.getHttpServer())
      .post(url('accept'))
      .set('Authorization', `Bearer ${session(PLAYER_A)}`)
      .send({})
      .expect(409);

    expect(res.body.code).toBe('MISIONES_ACTION_REFUSED');
    expect(res.body.userMessage).toEqual(expect.any(String));
  });
});
