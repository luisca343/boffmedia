import { INestApplication, ValidationPipe } from '@nestjs/common';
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
const BANNED = 'cccccccc-3333-4333-8333-cccccccccccc';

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
const { RookerController } =
  require('./rooker.controller') as typeof import('./rooker.controller');
const { RookerService } =
  require('./rooker.service') as typeof import('./rooker.service');
const { RookerSafetyService } =
  require('./services/rooker-safety.service') as typeof import('./services/rooker-safety.service');
const { RookerPhotoStorageService } =
  require('./services/rooker-photo-storage.service') as typeof import('./services/rooker-photo-storage.service');
const { RookerTodayService } =
  require('./services/rooker-today.service') as typeof import('./services/rooker-today.service');
const { JwtStrategy } =
  require('@api/auth/jwt.strategy') as typeof import('@api/auth/jwt.strategy');
const { JwtAuthGuard } =
  require('@api/auth/jwt-auth.guard') as typeof import('@api/auth/jwt-auth.guard');
const { BoffMediaUsersFacadeService } =
  require('@api/boffmedia/users/users.facade.service') as typeof import('@api/boffmedia/users/users.facade.service');
const { ContentBanGuard } =
  require('@api/boffmedia/moderation/content-ban.guard') as typeof import('@api/boffmedia/moderation/content-ban.guard');
const { ModerationService } =
  require('@api/boffmedia/moderation/moderation.service') as typeof import('@api/boffmedia/moderation/moderation.service');
const { ModerationRepository } =
  require('@api/boffmedia/moderation/repositories/moderation.repository') as typeof import('@api/boffmedia/moderation/repositories/moderation.repository');
const { AuditRepository } =
  require('@api/_repositories/boffmedia/audit.repository') as typeof import('@api/_repositories/boffmedia/audit.repository');
const { NotificationsService } =
  require('@api/boffmedia/notifications/notifications.service') as typeof import('@api/boffmedia/notifications/notifications.service');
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

// Fake service: the arguments it receives are the assertion (whose uuid reached
// the data layer).
const rooker = {
  getNotifications: jest.fn(),
  getBookmarks: jest.fn(),
  getFeed: jest.fn(),
  getThread: jest.fn(),
  getProfile: jest.fn(),
  getProfilePosts: jest.fn(),
  getSuggestions: jest.fn(),
  getToday: jest.fn(),
  search: jest.fn(),
  createPost: jest.fn(),
  getMe: jest.fn(),
  updateProfile: jest.fn(),
  block: jest.fn(),
  unblock: jest.fn(),
  mute: jest.fn(),
  unmute: jest.fn(),
};

// Only the ban lookup is stubbed: the real ModerationService and the real
// ContentBanGuard decide what a ban costs.
const moderationRepo = {
  findActiveContentBan: jest.fn(),
};

const BASE = '/smartrotom/rooker';

/**
 * "Player A cannot read player B's inbox or bookmarks", "a banned player cannot
 * trino" and "the viewer of a public read is the session, never a query uuid",
 * as behaviour. The real global `JwtAuthGuard` (APP_GUARD), a real passport
 * strategy, a real `Reflector`, the real `ContentBanGuard` and
 * `ModerationService` run. Only the Rooker service and the ban lookup are fake.
 */
describe('RookerController — ownership', () => {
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
      controllers: [RookerController],
      providers: [
        { provide: RookerService, useValue: rooker },
        // The same fake answers both services: the arguments it receives are the assertion.
        { provide: RookerTodayService, useValue: rooker },
        { provide: RookerSafetyService, useValue: rooker },
        { provide: RookerPhotoStorageService, useValue: {} },
        {
          provide: BoffMediaUsersFacadeService,
          useValue: { getUserById: jest.fn().mockResolvedValue({ id: 1 }) },
        },
        {
          provide: BoffMediaUsersRepository,
          useValue: { getSessionVersion: jest.fn().mockResolvedValue(0) },
        },
        { provide: ModerationRepository, useValue: moderationRepo },
        { provide: AuditRepository, useValue: {} },
        { provide: NotificationsService, useValue: {} },
        ModerationService,
        ContentBanGuard,
        JwtStrategy,
        ResponseInterceptor,
        Reflector,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    jwt = moduleRef.get(JwtService);
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as never));
    // Same options as main.ts: a stray query uuid must not turn into a 400.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.TERAS_API_TOKEN = SERVER_TOKEN;
    rooker.getNotifications.mockResolvedValue({ items: [], total: 0 });
    rooker.getBookmarks.mockResolvedValue({ items: [], hasMore: false });
    rooker.getFeed.mockResolvedValue({ items: [], hasMore: false });
    rooker.getThread.mockResolvedValue({ post: null, replies: [] });
    rooker.getProfile.mockResolvedValue({});
    rooker.getProfilePosts.mockResolvedValue({ items: [], hasMore: false });
    rooker.getSuggestions.mockResolvedValue({ items: [] });
    rooker.getToday.mockResolvedValue({ top: null, playing: [] });
    rooker.search.mockResolvedValue({ users: [], posts: [], tags: [] });
    rooker.createPost.mockResolvedValue({ id: 1 });
    rooker.getMe.mockResolvedValue({ handle: 'a' });
    rooker.updateProfile.mockResolvedValue({ handle: 'a' });
    for (const m of ['block', 'unblock', 'mute', 'unmute'] as const) {
      rooker[m].mockResolvedValue({ viewerBlocked: false, viewerMuted: false });
    }
    moderationRepo.findActiveContentBan.mockImplementation(
      async (subject: { uuid?: string | null }) =>
        subject.uuid === BANNED ? { id: 1 } : null,
    );
  });

  const sessionToken = (mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid });
  const bearer = (mcUuid?: string) => `Bearer ${sessionToken(mcUuid)}`;

  describe('GET notifications and bookmarks (owner only)', () => {
    it.each([
      ['notifications', 'getNotifications'],
      ['bookmarks', 'getBookmarks'],
    ] as const)(
      '%s: A naming B gets only A (uuid from the session)',
      async (route, method) => {
        await request(app.getHttpServer())
          .get(`${BASE}/${route}?uuid=${PLAYER_B}`)
          .set('Authorization', bearer(PLAYER_A))
          .expect(200);
        expect(rooker[method]).toHaveBeenCalledTimes(1);
        expect(rooker[method].mock.calls[0][0]).toBe(PLAYER_A);
      },
    );

    it.each([
      ['notifications', 'getNotifications'],
      ['bookmarks', 'getBookmarks'],
    ] as const)(
      '%s: no uuid at all still works for the signed-in owner',
      async (route, method) => {
        await request(app.getHttpServer())
          .get(`${BASE}/${route}`)
          .set('Authorization', bearer(PLAYER_A))
          .expect(200);
        expect(rooker[method].mock.calls[0][0]).toBe(PLAYER_A);
      },
    );

    it.each(['notifications', 'bookmarks'])(
      '%s: no token is 401 and nothing is read',
      async (route) => {
        await request(app.getHttpServer())
          .get(`${BASE}/${route}?uuid=${PLAYER_B}`)
          .expect(401);
        expect(rooker.getNotifications).not.toHaveBeenCalled();
        expect(rooker.getBookmarks).not.toHaveBeenCalled();
      },
    );

    it('a session with no linked player is 403', async () => {
      await request(app.getHttpServer())
        .get(`${BASE}/bookmarks`)
        .set('Authorization', bearer(undefined))
        .expect(403);
      expect(rooker.getBookmarks).not.toHaveBeenCalled();
    });
  });

  describe('POST posts (content ban)', () => {
    const body = (extra: object = {}) => ({
      uuid: PLAYER_A,
      text: 'hola',
      ...extra,
    });

    it('a banned player gets 403 MODERATION_CONTENT_BANNED on a trino', async () => {
      const res = await request(app.getHttpServer())
        .post(`${BASE}/posts`)
        .set('Authorization', bearer(BANNED))
        .send(body())
        .expect(403);
      expect(JSON.stringify(res.body)).toContain('MODERATION_CONTENT_BANNED');
      expect(rooker.createPost).not.toHaveBeenCalled();
    });

    it('a banned player gets 403 MODERATION_CONTENT_BANNED on a reply', async () => {
      const res = await request(app.getHttpServer())
        .post(`${BASE}/posts`)
        .set('Authorization', bearer(BANNED))
        .send(body({ parentId: 7 }))
        .expect(403);
      expect(JSON.stringify(res.body)).toContain('MODERATION_CONTENT_BANNED');
      expect(rooker.createPost).not.toHaveBeenCalled();
    });

    it('an unbanned player publishes (201) as the session uuid', async () => {
      await request(app.getHttpServer())
        .post(`${BASE}/posts`)
        .set('Authorization', bearer(PLAYER_A))
        .send(body({ uuid: PLAYER_B }))
        .expect(201);
      expect(rooker.createPost).toHaveBeenCalledTimes(1);
      expect(rooker.createPost.mock.calls[0][0].uuid).toBe(PLAYER_A);
    });

    it('an unbanned player replies (201)', async () => {
      await request(app.getHttpServer())
        .post(`${BASE}/posts`)
        .set('Authorization', bearer(PLAYER_A))
        .send(body({ parentId: 7 }))
        .expect(201);
    });

    it('no token is 401 and the ban is never consulted', async () => {
      await request(app.getHttpServer())
        .post(`${BASE}/posts`)
        .send(body())
        .expect(401);
      expect(moderationRepo.findActiveContentBan).not.toHaveBeenCalled();
    });
  });

  describe('public reads take the viewer from the session (D9)', () => {
    // [route, service method, index of the viewer in the call arguments]
    const READS = [
      ['feed', 'getFeed', 1],
      ['posts/5', 'getThread', 1],
      ['profile/ash', 'getProfile', 1],
      ['profile/ash/posts', 'getProfilePosts', 2],
      ['search?q=ash', 'search', 1],
      ['suggestions', 'getSuggestions', 0],
      ['today', 'getToday', 0],
    ] as const;

    const withUuid = (route: string, uuid: string) =>
      // The profile read names its viewer `viewer`, every other read `uuid`.
      `${BASE}/${route}${route.includes('?') ? '&' : '?'}${
        route === 'profile/ash' ? 'viewer' : 'uuid'
      }=${uuid}`;

    it.each(READS)(
      '%s: anonymous read is 200 with no viewer',
      async (route, method, idx) => {
        await request(app.getHttpServer()).get(`${BASE}/${route}`).expect(200);
        expect(rooker[method].mock.calls[0][idx]).toBeUndefined();
      },
    );

    it.each(READS)(
      '%s: an empty Bearer (guest client) is 200 with no viewer',
      async (route, method, idx) => {
        await request(app.getHttpServer())
          .get(`${BASE}/${route}`)
          .set('Authorization', 'Bearer ')
          .expect(200);
        expect(rooker[method].mock.calls[0][idx]).toBeUndefined();
      },
    );

    it.each(READS)(
      '%s: a signed-in read carries the caller as viewer',
      async (route, method, idx) => {
        await request(app.getHttpServer())
          .get(`${BASE}/${route}`)
          .set('Authorization', bearer(PLAYER_A))
          .expect(200);
        expect(rooker[method].mock.calls[0][idx]).toBe(PLAYER_A);
      },
    );

    it.each(READS)(
      '%s: a foreign ?uuid changes nothing (signed in and anonymous)',
      async (route, method, idx) => {
        await request(app.getHttpServer())
          .get(withUuid(route, PLAYER_B))
          .set('Authorization', bearer(PLAYER_A))
          .expect(200);
        expect(rooker[method].mock.calls[0][idx]).toBe(PLAYER_A);

        rooker[method].mockClear();
        await request(app.getHttpServer())
          .get(withUuid(route, PLAYER_B))
          .expect(200);
        expect(rooker[method].mock.calls[0][idx]).toBeUndefined();
      },
    );
  });

  describe('GET me (S1: the trainer is the session)', () => {
    it('a foreign ?uuid changes nothing: the session uuid is read', async () => {
      await request(app.getHttpServer())
        .get(`${BASE}/me?uuid=${PLAYER_B}`)
        .set('Authorization', bearer(PLAYER_A))
        .expect(200);
      expect(rooker.getMe).toHaveBeenCalledTimes(1);
      expect(rooker.getMe.mock.calls[0][0]).toBe(PLAYER_A);
    });

    it('a guest is 200 with nothing read', async () => {
      await request(app.getHttpServer())
        .get(`${BASE}/me?uuid=${PLAYER_B}`)
        .expect(200);
      expect(rooker.getMe).not.toHaveBeenCalled();
    });
  });

  describe('PATCH profile (W1: content ban)', () => {
    it('a banned player gets 403 MODERATION_CONTENT_BANNED and nothing is written', async () => {
      const res = await request(app.getHttpServer())
        .patch(`${BASE}/profile`)
        .set('Authorization', bearer(BANNED))
        .send({ uuid: BANNED, bio: 'x' })
        .expect(403);
      expect(JSON.stringify(res.body)).toContain('MODERATION_CONTENT_BANNED');
      expect(rooker.updateProfile).not.toHaveBeenCalled();
    });

    it('an unbanned player edits as the session uuid', async () => {
      await request(app.getHttpServer())
        .patch(`${BASE}/profile`)
        .set('Authorization', bearer(PLAYER_A))
        .send({ uuid: PLAYER_B, bio: 'x' })
        .expect(200);
      expect(rooker.updateProfile.mock.calls[0][0].uuid).toBe(PLAYER_A);
    });
  });

  describe('mute and block (session actor, no ban guard)', () => {
    it.each([
      ['post', 'block', 'block'],
      ['delete', 'block', 'unblock'],
      ['post', 'mute', 'mute'],
      ['delete', 'mute', 'unmute'],
    ] as const)(
      '%s %s: the actor is the session, a banned player still can',
      async (verb, route, method) => {
        await request(app.getHttpServer())
          [verb](`${BASE}/${route}`)
          .set('Authorization', bearer(BANNED))
          .send({ targetUuid: PLAYER_B })
          .expect(200);
        expect(rooker[method]).toHaveBeenCalledWith(BANNED, PLAYER_B);
      },
    );

    it.each(['block', 'mute'])('%s: no token is 401', async (route) => {
      await request(app.getHttpServer())
        .post(`${BASE}/${route}`)
        .send({ targetUuid: PLAYER_B })
        .expect(401);
      expect(rooker.block).not.toHaveBeenCalled();
      expect(rooker.mute).not.toHaveBeenCalled();
    });
  });
});
