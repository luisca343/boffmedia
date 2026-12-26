import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Injectable,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { IS_OPTIONAL_AUTH_KEY } from '@api/_utils/decorators/optional-auth.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { UserThrottlerGuard } from '@api/_utils/guards/user-throttler.guard';
import { MediaController } from './media.controller';
import { MewtubeController } from './mewtube.controller';
import { MewtwitchController } from './mewtwitch.controller';
import { MediaFacadeService } from './media.facade.service';
import { MediaUnavailableError } from './media.errors';

jest.mock('@/config/env', () => ({ env: {} }));

const logger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const facade = {
  listSources: jest.fn(),
  addSource: jest.fn(),
  removeSource: jest.fn(),
  serverRails: jest.fn(),
  wall: jest.fn(),
  serverCreators: jest.fn(),
  myAccounts: jest.fn(),
  setWallConsent: jest.fn(),
  listFollows: jest.fn(),
  follow: jest.fn(),
  unfollow: jest.fn(),
  listSaved: jest.fn(),
  savedState: jest.fn(),
  save: jest.fn(),
  unsave: jest.fn(),
  listHistory: jest.fn(),
  historyItem: jest.fn(),
  recordHistory: jest.fn(),
  removeHistoryItem: jest.fn(),
  clearHistory: jest.fn(),
  importHistory: jest.fn(),
  mediaSettings: jest.fn(),
  updateMediaSettings: jest.fn(),
  weeklyRanking: jest.fn(),
};

/** Mirrors the real guard: @Public() skips auth; otherwise a session is needed.
 *  Identity comes from test headers, standing in for the verified JWT. */
@Injectable()
class FakeJwtGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest();
    const id = req.headers['x-test-user'];
    const optional = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_AUTH_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    // @OptionalAuth(): anonymous stays reachable, a present identity is read.
    if (!id) return Boolean(optional);
    req.user = {
      userId: Number(id),
      roles: String(req.headers['x-test-roles'] ?? '')
        .split(',')
        .filter(Boolean),
      tokenType: req.headers['x-test-token'] ?? 'access',
      mcUuid: req.headers['x-test-uuid'],
    };
    return true;
  }
}

describe('Media controllers (guards, validation, delegation)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MediaController, MewtubeController, MewtwitchController],
      providers: [
        { provide: MediaFacadeService, useValue: facade },
        { provide: Logger, useValue: logger },
        Reflector,
        // Production runs JwtAuthGuard as the global APP_GUARD.
        { provide: APP_GUARD, useClass: FakeJwtGuard },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(FakeJwtGuard)
      // The throttler needs ThrottlerModule; the limits are covered by metadata below.
      .overrideGuard(UserThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(logger as never));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  const http = () => request(app.getHttpServer());
  const admin = {
    'x-test-user': '5',
    'x-test-roles': USER_ROLES.WINGULL2_ADMIN,
  };
  const player = { 'x-test-user': '6', 'x-test-roles': '' };
  const source = {
    provider: 'youtube',
    sourceType: 'channel',
    externalId: 'UC' + 'a'.repeat(22),
    kind: 'replays',
  };

  describe('public GETs answer signed-out', () => {
    it.each([
      ['/smartrotom/mewtube/server-rails', 'serverRails'],
      ['/smartrotom/mewtwitch/wall', 'wall'],
      ['/smartrotom/mewtwitch/server-creators', 'serverCreators'],
    ])('GET %s', async (path, method) => {
      (facade as Record<string, jest.Mock>)[method].mockResolvedValue({
        ok: true,
      });
      const res = await http().get(path);
      expect(res.status).toBe(200);
    });

    it('a missing upstream credential is a coded 503, not a crash', async () => {
      facade.wall.mockRejectedValue(
        new MediaUnavailableError(
          ApiErrorCode.MEDIA_UPSTREAM_NOT_CONFIGURED,
          'unset',
        ),
      );
      const res = await http().get('/smartrotom/mewtwitch/wall');
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('MEDIA_UPSTREAM_NOT_CONFIGURED');
    });
  });

  describe('admin sources (WINGULL2_ADMIN)', () => {
    it('refuses a signed-out caller', async () => {
      expect((await http().get('/smartrotom/media/admin/sources')).status).toBe(
        403,
      );
      expect(facade.listSources).not.toHaveBeenCalled();
    });

    it('403 for a signed-in player without WINGULL2_ADMIN on list, add and remove', async () => {
      expect(
        (await http().get('/smartrotom/media/admin/sources').set(player))
          .status,
      ).toBe(403);
      expect(
        (
          await http()
            .post('/smartrotom/media/admin/sources')
            .set(player)
            .send(source)
        ).status,
      ).toBe(403);
      expect(
        (await http().delete('/smartrotom/media/admin/sources/1').set(player))
          .status,
      ).toBe(403);
      expect(facade.listSources).not.toHaveBeenCalled();
      expect(facade.addSource).not.toHaveBeenCalled();
      expect(facade.removeSource).not.toHaveBeenCalled();
    });

    it('WINGULL2_ADMIN lists, adds with the session user as author, and removes', async () => {
      facade.listSources.mockResolvedValue([]);
      expect(
        (await http().get('/smartrotom/media/admin/sources').set(admin)).status,
      ).toBe(200);

      facade.addSource.mockResolvedValue({ id: 3 });
      const created = await http()
        .post('/smartrotom/media/admin/sources')
        .set(admin)
        .send(source);
      expect(created.status).toBe(201);
      expect(facade.addSource).toHaveBeenCalledWith(
        expect.objectContaining(source),
        5,
      );

      facade.removeSource.mockResolvedValue(undefined);
      expect(
        (await http().delete('/smartrotom/media/admin/sources/3').set(admin))
          .status,
      ).toBe(204);
      expect(facade.removeSource).toHaveBeenCalledWith(3);
    });

    it('an in-game session cannot add or remove (FullSessionGuard)', async () => {
      const ingame = { ...admin, 'x-test-token': 'ingame' };
      expect(
        (
          await http()
            .post('/smartrotom/media/admin/sources')
            .set(ingame)
            .send(source)
        ).status,
      ).toBe(403);
      expect(
        (await http().delete('/smartrotom/media/admin/sources/3').set(ingame))
          .status,
      ).toBe(403);
    });

    it('validates the body: unknown provider, extra fields, long id', async () => {
      const post = (body: object) =>
        http().post('/smartrotom/media/admin/sources').set(admin).send(body);
      expect((await post({ ...source, provider: 'vimeo' })).status).toBe(400);
      expect((await post({ ...source, extra: 1 })).status).toBe(400);
      expect(
        (await post({ ...source, externalId: 'x'.repeat(65) })).status,
      ).toBe(400);
      expect(facade.addSource).not.toHaveBeenCalled();
    });
  });

  describe('me/* routes read the owner from the session', () => {
    it('require a session', async () => {
      expect((await http().get('/smartrotom/media/me/accounts')).status).toBe(
        403,
      );
      expect(
        (
          await http()
            .put('/smartrotom/media/me/wall-consent')
            .send({ enabled: true })
        ).status,
      ).toBe(403);
    });

    it('accounts uses the session user id and ignores any id in the query', async () => {
      facade.myAccounts.mockResolvedValue({});
      await http()
        .get('/smartrotom/media/me/accounts?userId=999&uuid=x')
        .set(player);
      expect(facade.myAccounts).toHaveBeenCalledWith(6);
    });

    it('wall-consent uses the session user id; a userId in the body is rejected', async () => {
      facade.setWallConsent.mockResolvedValue({});
      const ok = await http()
        .put('/smartrotom/media/me/wall-consent')
        .set(player)
        .send({ enabled: true });
      expect(ok.status).toBe(200);
      expect(facade.setWallConsent).toHaveBeenCalledWith(6, true);

      const bad = await http()
        .put('/smartrotom/media/me/wall-consent')
        .set(player)
        .send({ enabled: true, userId: 1 });
      expect(bad.status).toBe(400);
      expect(
        (
          await http()
            .put('/smartrotom/media/me/wall-consent')
            .set(player)
            .send({ enabled: 'yes' })
        ).status,
      ).toBe(400);
    });
  });

  describe('library routes (P3)', () => {
    const UUID = '22222222-2222-2222-2222-222222222222';
    const OTHER = '99999999-9999-9999-9999-999999999999';
    const mc = { ...player, 'x-test-uuid': UUID };
    const UC = 'UC' + 'a'.repeat(22);
    const VIDEO = 'dQw4w9WgXcQ';
    const server = '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365';

    const routes: Array<[string, string, object | undefined]> = [
      ['get', '/smartrotom/media/follows', undefined],
      [
        'put',
        '/smartrotom/media/follows',
        { provider: 'twitch', channelId: '1' },
      ],
      ['delete', '/smartrotom/media/follows/twitch/1', { server }],
      ['get', '/smartrotom/media/history', undefined],
      [
        'get',
        `/smartrotom/media/history/item/youtube/video/${VIDEO}`,
        undefined,
      ],
      [
        'put',
        '/smartrotom/media/history',
        { provider: 'youtube', itemKind: 'video', itemId: VIDEO },
      ],
      [
        'delete',
        `/smartrotom/media/history/item/youtube/video/${VIDEO}`,
        { server },
      ],
      ['delete', '/smartrotom/media/history', { server }],
      ['post', '/smartrotom/media/history/import', { items: [] }],
      ['get', '/smartrotom/media/settings', undefined],
      ['patch', '/smartrotom/media/settings', { historyPaused: true }],
      ['get', '/smartrotom/mewtube/saved?kind=later', undefined],
      ['get', `/smartrotom/mewtube/saved/state/${VIDEO}`, undefined],
      ['put', `/smartrotom/mewtube/saved/later/${VIDEO}`, { server }],
      ['delete', `/smartrotom/mewtube/saved/later/${VIDEO}`, { server }],
    ];
    const call = (
      method: string,
      path: string,
      body: object | undefined,
      headers: Record<string, string>,
    ) => {
      const req = (http() as unknown as Record<string, (p: string) => any>)
        [method](path)
        .set(headers);
      return body ? req.send(body) : req;
    };

    it.each(routes)(
      '%s %s refuses a signed-out caller',
      async (m, path, body) => {
        const res = await call(m, path, body, {});
        expect([401, 403]).toContain(res.status);
        for (const fn of Object.values(facade))
          expect(fn).not.toHaveBeenCalled();
      },
    );

    it.each(routes)(
      '%s %s is 403 for an account without a player',
      async (m, path, body) => {
        const res = await call(m, path, body, player);
        expect(res.status).toBe(403);
        for (const fn of Object.values(facade))
          expect(fn).not.toHaveBeenCalled();
      },
    );

    it('ranking/week is public', async () => {
      facade.weeklyRanking.mockResolvedValue({ items: [], windowDays: 7 });
      const res = await http().get('/smartrotom/mewtube/ranking/week');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ items: [], windowDays: 7 });
    });

    it('the owner is the session uuid; a uuid in the query is ignored', async () => {
      facade.listFollows.mockResolvedValue([]);
      await http()
        .get(`/smartrotom/media/follows?provider=twitch&uuid=${OTHER}`)
        .set(mc);
      // forbidNonWhitelisted rejects the unknown query key before the facade.
      expect(facade.listFollows).not.toHaveBeenCalledWith(
        OTHER,
        expect.anything(),
      );

      await http().get('/smartrotom/media/follows?provider=twitch').set(mc);
      expect(facade.listFollows).toHaveBeenCalledWith(UUID, 'twitch');
    });

    it('a uuid in the body is rejected and never reaches the facade', async () => {
      const res = await http()
        .put('/smartrotom/media/follows')
        .set(mc)
        .send({ provider: 'twitch', channelId: '1', uuid: OTHER });
      expect(res.status).toBe(400);
      expect(facade.follow).not.toHaveBeenCalled();

      facade.follow.mockResolvedValue({});
      await http()
        .put('/smartrotom/media/follows')
        .set(mc)
        .send({ provider: 'youtube', channelId: UC, server });
      expect(facade.follow).toHaveBeenCalledWith(
        UUID,
        expect.objectContaining({ provider: 'youtube', channelId: UC }),
      );
    });

    it('saved and history writes use the session uuid', async () => {
      facade.save.mockResolvedValue({});
      facade.unsave.mockResolvedValue(undefined);
      facade.recordHistory.mockResolvedValue({ recorded: true, paused: false });
      facade.clearHistory.mockResolvedValue({ deleted: 2 });
      facade.updateMediaSettings.mockResolvedValue({});

      await http()
        .put(`/smartrotom/mewtube/saved/liked/${VIDEO}`)
        .set(mc)
        .send({});
      expect(facade.save).toHaveBeenCalledWith(UUID, 'liked', VIDEO);
      expect(
        (
          await http()
            .delete(`/smartrotom/mewtube/saved/liked/${VIDEO}`)
            .set(mc)
            .send({})
        ).status,
      ).toBe(204);
      expect(facade.unsave).toHaveBeenCalledWith(UUID, 'liked', VIDEO);

      const rec = await http().put('/smartrotom/media/history').set(mc).send({
        provider: 'youtube',
        itemKind: 'video',
        itemId: VIDEO,
        positionSec: 5,
      });
      expect(rec.body).toEqual({ recorded: true, paused: false });
      expect(facade.recordHistory).toHaveBeenCalledWith(
        UUID,
        expect.anything(),
      );

      const cleared = await http()
        .delete('/smartrotom/media/history')
        .set(mc)
        .send({});
      expect(cleared.body).toEqual({ deleted: 2 });
      expect(facade.clearHistory).toHaveBeenCalledWith(UUID, undefined);

      // One app only: MewTube's Borrar todo leaves the Twitch history alone.
      await http()
        .delete('/smartrotom/media/history?provider=youtube')
        .set(mc)
        .send({});
      expect(facade.clearHistory).toHaveBeenLastCalledWith(UUID, 'youtube');
      expect(
        (
          await http()
            .delete('/smartrotom/media/history?provider=vimeo')
            .set(mc)
            .send({})
        ).status,
      ).toBe(400);

      await http()
        .patch('/smartrotom/media/settings')
        .set(mc)
        .send({ historyPaused: true });
      expect(facade.updateMediaSettings).toHaveBeenCalledWith(
        UUID,
        expect.anything(),
      );
    });

    it('validates bodies: position, duration and import size', async () => {
      const put = (body: object) =>
        http().put('/smartrotom/media/history').set(mc).send(body);
      const base = { provider: 'youtube', itemKind: 'video', itemId: VIDEO };
      expect((await put({ ...base, positionSec: -1 })).status).toBe(400);
      expect((await put({ ...base, durationSec: 0 })).status).toBe(400);
      expect((await put({ ...base, durationSec: 86401 })).status).toBe(400);
      expect((await put({ ...base, positionSec: 1.5 })).status).toBe(400);

      const item = {
        provider: 'youtube',
        itemKind: 'video',
        itemId: VIDEO,
        watchedAt: '2026-12-01T00:00:00Z',
      };
      const imp = (items: object[]) =>
        http().post('/smartrotom/media/history/import').set(mc).send({ items });
      expect((await imp(Array(101).fill(item))).status).toBe(400);
      expect((await imp([{ ...item, watchedAt: 'yesterday' }])).status).toBe(
        400,
      );
      facade.importHistory.mockResolvedValue({
        imported: 1,
        skipped: 0,
        paused: false,
      });
      expect((await imp(Array(100).fill(item))).status).toBe(200);
      expect(facade.recordHistory).not.toHaveBeenCalled();
    });

    it('rejects unknown saved kinds and bad query values', async () => {
      expect(
        (await http().get('/smartrotom/mewtube/saved?kind=nope').set(mc))
          .status,
      ).toBe(400);
      expect(
        (await http().get('/smartrotom/mewtube/saved').set(mc)).status,
      ).toBe(400);
      expect(
        (await http().get('/smartrotom/media/history?limit=500').set(mc))
          .status,
      ).toBe(400);
    });
  });
});
