import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');

const JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';
const PLAYER_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

jest.mock('@/config/env', () => ({
  get env() {
    return { TERAS_API_TOKEN: 'teras-server-token-for-tests', JWT_SECRET };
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
const { notDeleted } =
  require('./rooker.repository') as typeof import('./rooker.repository');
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

// SL6: nobody is muted or blocked in these specs.
const noSafety = {
  hiddenAuthorsFor: async () => [] as string[],
  assertNotBlocked: async () => undefined,
  relationBetween: async () => ({
    viewerBlocked: false,
    viewerMuted: false,
    blockedYou: false,
  }),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const BASE = '/smartrotom/rooker';

describe('notDeleted()', () => {
  it('renders the soft-delete filter on rotom_rooker_posts.deleted_at', () => {
    const { sql } = new MySqlDialect().sqlToQuery(notDeleted());
    expect(sql).toContain('`rotom_rooker_posts`.`deleted_at` is null');
  });
});

describe('RookerService — delete, restore, tombstone, new trinos', () => {
  const repo = {
    findPost: jest.fn(),
    findPostAny: jest.fn(),
    softDelete: jest.fn(),
    restore: jest.fn(),
    hasVisibleReplies: jest.fn(),
    findReplyIds: jest.fn(),
    findFollowees: jest.fn(),
    countNewerThan: jest.fn(),
    hydrate: jest.fn(),
  };
  const service = new RookerService(
    repo as never,
    {} as never,
    {} as never,
    noSafety as never,
    {} as never,
  );

  const row = (over: Record<string, unknown> = {}) => ({
    id: 7,
    uuid: PLAYER_A,
    deletedAt: null,
    createdAt: new Date(1),
    ...over,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    repo.hydrate.mockResolvedValue([]);
    repo.findReplyIds.mockResolvedValue([]);
  });

  describe('deletePost', () => {
    it('soft-deletes for the author', async () => {
      repo.findPost.mockResolvedValue(row());
      await expect(service.deletePost(7, PLAYER_A)).resolves.toEqual({
        ok: true,
        id: 7,
      });
      expect(repo.softDelete).toHaveBeenCalledWith(7);
    });

    it('403 for anybody else and nothing is deleted', async () => {
      repo.findPost.mockResolvedValue(row());
      await expect(service.deletePost(7, PLAYER_B)).rejects.toMatchObject({
        status: 403,
      });
      expect(repo.softDelete).not.toHaveBeenCalled();
    });

    it('404 when the trino is already deleted (findPost hides it)', async () => {
      repo.findPost.mockResolvedValue(null);
      await expect(service.deletePost(7, PLAYER_A)).rejects.toMatchObject({
        status: 404,
      });
    });
  });

  describe('restorePost', () => {
    it('restores a deleted trino for its author, with no time limit', async () => {
      const longAgo = new Date('2020-01-01T00:00:00Z');
      repo.findPostAny.mockResolvedValue(row({ deletedAt: longAgo }));
      repo.hydrate.mockResolvedValue([{ id: 7 }]);
      await expect(service.restorePost(7, PLAYER_A)).resolves.toEqual({
        id: 7,
      });
      expect(repo.restore).toHaveBeenCalledWith(7);
    });

    it('403 for a non-author and nothing is restored', async () => {
      repo.findPostAny.mockResolvedValue(row({ deletedAt: new Date() }));
      await expect(service.restorePost(7, PLAYER_B)).rejects.toMatchObject({
        status: 403,
      });
      expect(repo.restore).not.toHaveBeenCalled();
    });

    it('404 when the trino never existed', async () => {
      repo.findPostAny.mockResolvedValue(null);
      await expect(service.restorePost(7, PLAYER_A)).rejects.toMatchObject({
        status: 404,
      });
    });

    it('is a no-op on a trino that is not deleted', async () => {
      repo.findPostAny.mockResolvedValue(row());
      repo.hydrate.mockResolvedValue([{ id: 7 }]);
      await service.restorePost(7, PLAYER_A);
      expect(repo.restore).not.toHaveBeenCalled();
    });
  });

  describe('getThread', () => {
    it('a live trino answers post + replies, deleted false', async () => {
      repo.findPostAny.mockResolvedValue(row());
      repo.hydrate.mockResolvedValueOnce([{ id: 7 }]).mockResolvedValueOnce([]);
      const thread = await service.getThread(7);
      expect(thread.deleted).toBe(false);
      expect(thread.post).toEqual({ id: 7 });
    });

    it('a deleted trino with surviving replies is a tombstone (post null, deleted true)', async () => {
      repo.findPostAny.mockResolvedValue(row({ deletedAt: new Date() }));
      repo.hasVisibleReplies.mockResolvedValue(true);
      repo.hydrate.mockResolvedValue([{ id: 8, parentId: 7 }]);
      const thread = await service.getThread(7);
      expect(thread).toEqual({
        post: null,
        deleted: true,
        replies: [{ id: 8, parentId: 7 }],
      });
    });

    it('a deleted trino with no surviving replies is a 404', async () => {
      repo.findPostAny.mockResolvedValue(row({ deletedAt: new Date() }));
      repo.hasVisibleReplies.mockResolvedValue(false);
      await expect(service.getThread(7)).rejects.toMatchObject({
        status: 404,
      });
    });

    it('a trino that never existed is a 404', async () => {
      repo.findPostAny.mockResolvedValue(null);
      await expect(service.getThread(7)).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('getNewSince', () => {
    it('parati counts without a viewer', async () => {
      repo.countNewerThan.mockResolvedValue({ count: 2, authors: [] });
      await expect(
        service.getNewSince(10, 'parati', undefined),
      ).resolves.toEqual({ count: 2, authors: [] });
      expect(repo.countNewerThan).toHaveBeenCalledWith(
        10,
        'parati',
        undefined,
        [],
        [],
      );
    });

    it('siguiendo is zero for an anonymous reader', async () => {
      await expect(
        service.getNewSince(10, 'siguiendo', undefined),
      ).resolves.toEqual({ count: 0, authors: [] });
      expect(repo.countNewerThan).not.toHaveBeenCalled();
    });

    it('siguiendo passes the viewer’s followees and the kind filter', async () => {
      repo.findFollowees.mockResolvedValue(['f1']);
      repo.countNewerThan.mockResolvedValue({ count: 1, authors: [] });
      await service.getNewSince(10, 'siguiendo', PLAYER_A, 'capture');
      expect(repo.countNewerThan).toHaveBeenCalledWith(
        10,
        'siguiendo',
        'capture',
        ['f1'],
        [],
      );
    });
  });
});

describe('RookerController — feed/new, delete and restore routes', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const rooker = {
    getNewSince: jest.fn(),
    getThread: jest.fn(),
    deletePost: jest.fn(),
    restorePost: jest.fn(),
  };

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
        { provide: RookerTodayService, useValue: {} },
        { provide: RookerSafetyService, useValue: {} },
        { provide: RookerPhotoStorageService, useValue: {} },
        {
          provide: BoffMediaUsersFacadeService,
          useValue: { getUserById: jest.fn().mockResolvedValue({ id: 1 }) },
        },
        {
          provide: BoffMediaUsersRepository,
          useValue: { getSessionVersion: jest.fn().mockResolvedValue(0) },
        },
        {
          provide: ModerationRepository,
          useValue: { findActiveContentBan: jest.fn() },
        },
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
    rooker.getNewSince.mockResolvedValue({ count: 0, authors: [] });
    rooker.getThread.mockResolvedValue({
      post: null,
      deleted: false,
      replies: [],
    });
    rooker.deletePost.mockResolvedValue({ ok: true, id: 7 });
    rooker.restorePost.mockResolvedValue({ id: 7 });
  });

  const bearer = (mcUuid?: string) =>
    `Bearer ${jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid })}`;

  it('feed/new is its own route, not posts/:id, and reads the viewer from the session', async () => {
    await request(app.getHttpServer())
      .get(`${BASE}/feed/new?since=12&tab=siguiendo&type=battle`)
      .set('Authorization', bearer(PLAYER_A))
      .expect(200);
    expect(rooker.getThread).not.toHaveBeenCalled();
    expect(rooker.getNewSince).toHaveBeenCalledWith(
      12,
      'siguiendo',
      PLAYER_A,
      'battle',
    );
  });

  it('feed/new answers an anonymous reader (no viewer)', async () => {
    await request(app.getHttpServer())
      .get(`${BASE}/feed/new?since=0`)
      .expect(200);
    expect(rooker.getNewSince).toHaveBeenCalledWith(
      0,
      'parati',
      undefined,
      undefined,
    );
  });

  it.each(['', '?since=-1', '?since=abc', '?since=1&tab=nope'])(
    'feed/new%s is a 400',
    async (qs) => {
      await request(app.getHttpServer())
        .get(`${BASE}/feed/new${qs}`)
        .expect(400);
      expect(rooker.getNewSince).not.toHaveBeenCalled();
    },
  );

  it('restore takes the author from the session, never the body', async () => {
    await request(app.getHttpServer())
      .post(`${BASE}/posts/7/restore`)
      .set('Authorization', bearer(PLAYER_A))
      .send({ uuid: PLAYER_B })
      .expect(200);
    expect(rooker.restorePost).toHaveBeenCalledWith(
      7,
      PLAYER_A,
      expect.any(Array),
    );
  });

  it('restore without a session is a 401 and nothing runs', async () => {
    await request(app.getHttpServer())
      .post(`${BASE}/posts/7/restore`)
      .send({ uuid: PLAYER_A })
      .expect(401);
    expect(rooker.restorePost).not.toHaveBeenCalled();
  });

  it('delete takes the author from the session, never the body', async () => {
    await request(app.getHttpServer())
      .delete(`${BASE}/posts/7`)
      .set('Authorization', bearer(PLAYER_A))
      .send({ uuid: PLAYER_B })
      .expect(200);
    expect(rooker.deletePost).toHaveBeenCalledWith(
      7,
      PLAYER_A,
      expect.any(Array),
    );
  });
});
