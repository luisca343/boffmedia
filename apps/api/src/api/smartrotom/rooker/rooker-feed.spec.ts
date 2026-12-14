import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');

const JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';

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

describe('GET feed — type filter (controller)', () => {
  let app: INestApplication;
  const rooker = { getFeed: jest.fn() };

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
    rooker.getFeed.mockResolvedValue({ items: [], hasMore: false });
  });

  it.each(['parati', 'siguiendo'])(
    'passes type to the service on the %s tab',
    async (tab) => {
      await request(app.getHttpServer())
        .get(`${BASE}/feed?tab=${tab}&type=capture`)
        .expect(200);
      expect(rooker.getFeed).toHaveBeenCalledTimes(1);
      expect(rooker.getFeed.mock.calls[0][0]).toBe(tab);
      expect(rooker.getFeed.mock.calls[0][4]).toBe('capture');
    },
  );

  it('leaves type undefined when it is not sent', async () => {
    await request(app.getHttpServer()).get(`${BASE}/feed`).expect(200);
    expect(rooker.getFeed.mock.calls[0][4]).toBeUndefined();
  });

  it('rejects an unknown type with 400', async () => {
    await request(app.getHttpServer())
      .get(`${BASE}/feed?type=poll`)
      .expect(400);
    expect(rooker.getFeed).not.toHaveBeenCalled();
  });
});

describe('RookerService.getFeed — type reaches the data layer', () => {
  const repo = {
    feedParati: jest.fn(),
    feedSiguiendoCandidates: jest.fn(),
    findFollowees: jest.fn(),
    hydrate: jest.fn(),
  };
  const service = new RookerService(
    repo as never,
    {} as never,
    {} as never,
    noSafety as never,
    {} as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repo.feedParati.mockResolvedValue([]);
    repo.feedSiguiendoCandidates.mockResolvedValue([]);
    repo.findFollowees.mockResolvedValue(['f1']);
    repo.hydrate.mockResolvedValue([]);
  });

  it('parati filters by type', async () => {
    await service.getFeed('parati', undefined, 20, 0, 'battle');
    expect(repo.feedParati).toHaveBeenCalledWith(21, 0, 'battle', []);
  });

  it('siguiendo filters by type', async () => {
    await service.getFeed('siguiendo', 'viewer', 20, 0, 'media');
    expect(repo.feedSiguiendoCandidates).toHaveBeenCalledWith(
      ['f1'],
      21,
      'media',
      [],
    );
  });
});
