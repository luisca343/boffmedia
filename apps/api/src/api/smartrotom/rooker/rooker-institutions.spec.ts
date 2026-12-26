import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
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
const {
  INSTITUTION_UUIDS,
  ROOKER_INSTITUTION_ROLES,
  institutionsHeldBy,
  institutionOfUuid,
} = require('./institutions') as typeof import('./institutions');
const { USER_ROLES } =
  require('@api/_utils/auth/roles.constants') as typeof import('@api/_utils/auth/roles.constants');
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
const { RookerNotifyService } =
  require('./services/rooker-notify.service') as typeof import('./services/rooker-notify.service');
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
const GOB = INSTITUTION_UUIDS.gobierno;
const LIGA = INSTITUTION_UUIDS.liga;

describe('institution role map', () => {
  it('Gobierno <- WINGULL2_GOBIERNO and Liga <- WINGULL2_ADMIN (spec Q3)', () => {
    expect(ROOKER_INSTITUTION_ROLES.gobierno).toEqual([
      USER_ROLES.WINGULL2_GOBIERNO,
    ]);
    expect(ROOKER_INSTITUTION_ROLES.liga).toEqual([USER_ROLES.WINGULL2_ADMIN]);
  });

  it('holds only what the roles grant; no roles holds nothing', () => {
    expect(institutionsHeldBy([USER_ROLES.WINGULL2_GOBIERNO])).toEqual([
      'gobierno',
    ]);
    expect(institutionsHeldBy([USER_ROLES.WINGULL2_ADMIN])).toEqual(['liga']);
    expect(institutionsHeldBy([])).toEqual([]);
    expect(institutionsHeldBy(undefined)).toEqual([]);
    // A rank title is not the institution role.
    expect(institutionsHeldBy([USER_ROLES.WINGULL2_ALCALDE])).toEqual([]);
  });

  it('maps an institution uuid back to its institution, a player to null', () => {
    expect(institutionOfUuid(GOB)).toBe('gobierno');
    expect(institutionOfUuid(LIGA)).toBe('liga');
    expect(institutionOfUuid(PLAYER_A)).toBeNull();
  });
});

describe('Rooker institutions over HTTP (real service, fake repository)', () => {
  let app: INestApplication;
  let jwt: InstanceType<typeof JwtService>;

  const repo = {
    findPost: jest.fn(),
    findProfileByUuid: jest.fn(),
    createPost: jest.fn(),
    insertHashtags: jest.fn(),
    setPinned: jest.fn(),
    findPostAny: jest.fn(),
    softDelete: jest.fn(),
    restore: jest.fn(),
    hydrate: jest.fn(),
  };
  const notifications = {
    createNotification: jest.fn().mockResolvedValue({ id: 1 }),
  };
  const refs = {
    findExisting: jest.fn().mockResolvedValue(null),
    insert: jest.fn().mockResolvedValue(undefined),
  };
  const notifier = new RookerNotifyService(
    refs as never,
    notifications as never,
    noSafety as never,
    repo as never,
  );
  const service = new RookerService(
    repo as never,
    notifier as never,
    {} as never,
    noSafety as never,
    {} as never,
  );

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
        { provide: RookerService, useValue: service },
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
    repo.createPost.mockResolvedValue(70);
    repo.hydrate.mockResolvedValue([{ id: 70 }]);
    repo.findProfileByUuid.mockImplementation(async (uuid: string) =>
      uuid === GOB
        ? { uuid: GOB, handle: 'gobierno', institution: 'gobierno' }
        : uuid === LIGA
          ? { uuid: LIGA, handle: 'ligaboff', institution: 'liga' }
          : { uuid, handle: 'ash', institution: null },
    );
  });

  // `roles: []` is exactly what an in-game token carries (auth.service.ts).
  const bearer = (roles: string[], mcUuid = PLAYER_A) =>
    `Bearer ${jwt.sign({ sub: 1, username: 'tester', roles, mcUuid })}`;

  const publish = (token: string, body: Record<string, unknown>) =>
    request(app.getHttpServer())
      .post(`${BASE}/posts`)
      .set('Authorization', token)
      .send({ uuid: PLAYER_A, text: 'Aviso oficial', ...body });

  describe('publish as an institution', () => {
    it('a WINGULL2_GOBIERNO holder publishes as Gobierno: the author is the institution account', async () => {
      await publish(bearer([USER_ROLES.WINGULL2_GOBIERNO]), {
        asInstitution: 'gobierno',
      }).expect(201);
      expect(repo.createPost).toHaveBeenCalledWith(
        expect.objectContaining({ uuid: GOB, text: 'Aviso oficial' }),
      );
    });

    it('a WINGULL2_ADMIN holder publishes as Liga Boff', async () => {
      await publish(bearer([USER_ROLES.WINGULL2_ADMIN]), {
        asInstitution: 'liga',
      }).expect(201);
      expect(repo.createPost).toHaveBeenCalledWith(
        expect.objectContaining({ uuid: LIGA }),
      );
    });

    it('without asInstitution the author is the session player, even for staff', async () => {
      await publish(bearer([USER_ROLES.WINGULL2_GOBIERNO]), {}).expect(201);
      expect(repo.createPost).toHaveBeenCalledWith(
        expect.objectContaining({ uuid: PLAYER_A }),
      );
    });

    it('a forged asInstitution is a 403 and nothing is written', async () => {
      await publish(bearer([]), { asInstitution: 'gobierno' }).expect(403);
      await publish(bearer([USER_ROLES.WINGULL2_GOBIERNO]), {
        asInstitution: 'liga',
      }).expect(403);
      await publish(bearer([USER_ROLES.WINGULL2_ADMIN]), {
        asInstitution: 'gobierno',
      }).expect(403);
      expect(repo.createPost).not.toHaveBeenCalled();
    });

    it('the in-game principal (roles []) can never publish as an institution', async () => {
      await publish(bearer([]), { asInstitution: 'liga' }).expect(403);
      expect(repo.createPost).not.toHaveBeenCalled();
    });

    it('an unknown institution is a 400', async () => {
      await publish(bearer([USER_ROLES.WINGULL2_GOBIERNO]), {
        asInstitution: 'clan',
      }).expect(400);
      expect(repo.createPost).not.toHaveBeenCalled();
    });

    it('409 when the institution account has not been seeded', async () => {
      repo.findProfileByUuid.mockResolvedValue(null);
      await publish(bearer([USER_ROLES.WINGULL2_GOBIERNO]), {
        asInstitution: 'gobierno',
      }).expect(409);
      expect(repo.createPost).not.toHaveBeenCalled();
    });
  });

  describe('pin', () => {
    const pin = (token?: string) => {
      const req = request(app.getHttpServer()).post(`${BASE}/posts/70/pin`);
      if (token) req.set('Authorization', token);
      return req.send({ uuid: PLAYER_A });
    };

    it('staff of the institution toggles the pin on its trino', async () => {
      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: null,
        pinned: false,
      });
      await pin(bearer([USER_ROLES.WINGULL2_GOBIERNO])).expect(200);
      expect(repo.setPinned).toHaveBeenCalledWith(70, true);

      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: null,
        pinned: true,
      });
      await pin(bearer([USER_ROLES.WINGULL2_GOBIERNO])).expect(200);
      expect(repo.setPinned).toHaveBeenLastCalledWith(70, false);
    });

    it('the in-game principal (roles []) and plain players get 403', async () => {
      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: null,
        pinned: false,
      });
      await pin(bearer([])).expect(403);
      expect(repo.setPinned).not.toHaveBeenCalled();
    });

    it("staff of the OTHER institution cannot pin this institution's trino", async () => {
      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: null,
        pinned: false,
      });
      await pin(bearer([USER_ROLES.WINGULL2_ADMIN])).expect(403);
      expect(repo.setPinned).not.toHaveBeenCalled();
    });

    it("staff cannot pin an ordinary player's trino", async () => {
      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: PLAYER_A,
        parentId: null,
        pinned: false,
      });
      await pin(
        bearer([USER_ROLES.WINGULL2_GOBIERNO, USER_ROLES.WINGULL2_ADMIN]),
      ).expect(403);
      expect(repo.setPinned).not.toHaveBeenCalled();
    });

    it('a reply cannot be pinned (400) and a missing trino is a 404', async () => {
      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: 5,
        pinned: false,
      });
      await pin(bearer([USER_ROLES.WINGULL2_GOBIERNO])).expect(400);
      repo.findPost.mockResolvedValue(null);
      await pin(bearer([USER_ROLES.WINGULL2_GOBIERNO])).expect(404);
      expect(repo.setPinned).not.toHaveBeenCalled();
    });

    it('no session is a 401', async () => {
      await pin().expect(401);
      expect(repo.findPost).not.toHaveBeenCalled();
    });
  });

  describe('delete and restore an institution trino (owner 2026-12-14)', () => {
    const del = (token: string) =>
      request(app.getHttpServer())
        .delete(`${BASE}/posts/70`)
        .set('Authorization', token)
        .send({ uuid: PLAYER_A });
    const restore = (token: string) =>
      request(app.getHttpServer())
        .post(`${BASE}/posts/70/restore`)
        .set('Authorization', token)
        .send({ uuid: PLAYER_A });

    it('staff of the institution deletes and restores its trino', async () => {
      repo.findPost.mockResolvedValue({ id: 70, uuid: GOB, parentId: null });
      await del(bearer([USER_ROLES.WINGULL2_GOBIERNO])).expect(200);
      expect(repo.softDelete).toHaveBeenCalledWith(70);

      repo.findPostAny.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: null,
        deletedAt: new Date(),
      });
      await restore(bearer([USER_ROLES.WINGULL2_GOBIERNO])).expect(200);
      expect(repo.restore).toHaveBeenCalledWith(70);
    });

    it('plain players, the in-game principal and the other institution get 403', async () => {
      repo.findPost.mockResolvedValue({ id: 70, uuid: GOB, parentId: null });
      repo.findPostAny.mockResolvedValue({
        id: 70,
        uuid: GOB,
        parentId: null,
        deletedAt: new Date(),
      });
      for (const roles of [[], [USER_ROLES.WINGULL2_ADMIN]]) {
        await del(bearer(roles)).expect(403);
        await restore(bearer(roles)).expect(403);
      }
      expect(repo.softDelete).not.toHaveBeenCalled();
      expect(repo.restore).not.toHaveBeenCalled();
    });

    it("the role grants nothing over an ordinary player's trino", async () => {
      repo.findPost.mockResolvedValue({
        id: 70,
        uuid: PLAYER_B,
        parentId: null,
      });
      await del(
        bearer([USER_ROLES.WINGULL2_GOBIERNO, USER_ROLES.WINGULL2_ADMIN]),
      ).expect(403);
      expect(repo.softDelete).not.toHaveBeenCalled();
    });
  });

  describe('notifications skip institution accounts', () => {
    const notify = (recipient: string) =>
      (
        notifier as unknown as {
          notify: (input: Record<string, unknown>) => Promise<void>;
        }
      ).notify({
        recipient,
        actor: PLAYER_A,
        kind: 'follow',
        postId: null,
        title: 'title',
        body: 'body',
        link: '/link',
      });

    it('writes nothing for Gobierno or Liga Boff, and still notifies players', async () => {
      await notify(GOB);
      await notify(LIGA);
      expect(notifications.createNotification).not.toHaveBeenCalled();
      await notify(PLAYER_B);
      expect(notifications.createNotification).toHaveBeenCalledTimes(1);
    });
  });
});

describe('verified seal comes from the profile institution, never from a role', () => {
  it('getProfile: isVerified is true only for an institution row', async () => {
    const repo = {
      findProfileByHandle: jest.fn(),
      profileCounts: jest.fn().mockResolvedValue({
        posts: 0,
        followers: 0,
        following: 0,
      }),
      trainerStats: jest.fn().mockResolvedValue({}),
      resolveVitrina: jest.fn().mockResolvedValue([]),
      findFollow: jest.fn().mockResolvedValue(null),
    };
    const svc = new RookerService(
      repo as never,
      {} as never,
      {
        countPokemon: () => 1,
      } as never,
      noSafety as never,
      {} as never,
    );
    const base = {
      uuid: GOB,
      username: 'Gobierno',
      handle: 'gobierno',
      createdAt: null,
    };

    repo.findProfileByHandle.mockResolvedValue({
      ...base,
      institution: 'gobierno',
    });
    await expect(svc.getProfile('gobierno')).resolves.toMatchObject({
      institution: 'gobierno',
      isVerified: true,
    });

    repo.findProfileByHandle.mockResolvedValue({
      ...base,
      uuid: PLAYER_A,
      handle: 'ash',
      institution: null,
    });
    await expect(svc.getProfile('ash')).resolves.toMatchObject({
      institution: null,
      isVerified: false,
    });
  });
});
