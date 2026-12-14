import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { mkdtemp, readdir, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');

const JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';
const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const BANNED = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

jest.mock('@/config/env', () => ({
  get env() {
    return { TERAS_API_TOKEN: 'teras-server-token-for-tests', JWT_SECRET };
  },
}));

// The real storage writes under the uploads root; point it at a temp dir.
// `var`: hoisted jest.mock factories run before a `let` would be initialised.
// eslint-disable-next-line no-var
var mockUploadsRoot = '';
jest.mock('@/config/paths', () => ({
  ...jest.requireActual('@/config/paths'),
  uploadsPath: (...segments: string[]) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('path').join(mockUploadsRoot ?? '', ...segments),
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

const BASE = '/smartrotom/rooker';
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const WEBP = Buffer.concat([
  Buffer.from('RIFF', 'latin1'),
  Buffer.from([1, 0, 0, 0]),
  Buffer.from('WEBP', 'latin1'),
  Buffer.from('VP8 ', 'latin1'),
]);
const GIF = Buffer.from('GIF89a\u0001\u0000', 'latin1');
const SCRIPT = Buffer.from('<?php system($_GET["c"]); ?>', 'utf8');
const PLACE = {
  name: 'Mi casa',
  dimension: 'minecraft:overworld',
  x: -120,
  y: 64,
  z: 310,
};

describe('RookerController — Foto upload and Lugar (RF-100..RF-103)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const rooker = { createPost: jest.fn() };
  const moderationRepo = { findActiveContentBan: jest.fn() };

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
        RookerPhotoStorageService,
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

  beforeEach(async () => {
    jest.clearAllMocks();
    mockUploadsRoot = await mkdtemp(join(tmpdir(), 'rooker-uploads-'));
    rooker.createPost.mockResolvedValue({ id: 1 });
    moderationRepo.findActiveContentBan.mockImplementation(
      async (subject: { uuid?: string | null }) =>
        subject.uuid === BANNED ? { id: 1 } : null,
    );
  });

  afterEach(async () => {
    await rm(mockUploadsRoot, { recursive: true, force: true });
  });

  const bearer = (mcUuid = PLAYER) =>
    `Bearer ${jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid })}`;
  const written = async () => {
    try {
      return await readdir(join(mockUploadsRoot, 'rooker'));
    } catch {
      return [];
    }
  };
  const upload = (buffer: Buffer, contentType: string, auth = bearer()) =>
    request(app.getHttpServer())
      .post(`${BASE}/uploads`)
      .set('Authorization', auth)
      .attach('image', buffer, { filename: 'shot.png', contentType });

  it.each([
    [JPG, 'image/jpeg', '.jpg'],
    [PNG, 'image/png', '.png'],
    [WEBP, 'image/webp', '.webp'],
  ])(
    'accepts %#: stored under uploads/rooker with a random name and the sniffed extension',
    async (buf, type, ext) => {
      const res = await upload(buf, type);
      expect(res.status).toBe(201);
      const url: string = res.body.data?.url ?? res.body.url;
      expect(url).toMatch(
        new RegExp(`^/uploads/rooker/[0-9a-f-]{36}\\${ext}$`),
      );
      const files = await written();
      expect(files).toHaveLength(1);
      expect(url).toBe(`/uploads/rooker/${files[0]}`);
      expect(await readFile(join(mockUploadsRoot, 'rooker', files[0]))).toEqual(
        buf,
      );
    },
  );

  it('refuses a gif, even a real one, and writes nothing', async () => {
    expect((await upload(GIF, 'image/gif')).status).toBe(400);
    expect((await upload(GIF, 'image/png')).status).toBe(400);
    expect(await written()).toEqual([]);
  });

  it('refuses a script renamed .png and writes nothing', async () => {
    expect((await upload(SCRIPT, 'image/png')).status).toBe(400);
    expect(await written()).toEqual([]);
  });

  it('refuses bytes that contradict the declared type', async () => {
    expect((await upload(PNG, 'image/jpeg')).status).toBe(400);
    expect(await written()).toEqual([]);
  });

  it('refuses more than 8 MB with 413 and writes nothing', async () => {
    const big = Buffer.concat([JPG, Buffer.alloc(9 * 1024 * 1024)]);
    expect((await upload(big, 'image/jpeg')).status).toBe(413);
    expect(await written()).toEqual([]);
  });

  it('a request without an image is 400', async () => {
    const res = await request(app.getHttpServer())
      .post(`${BASE}/uploads`)
      .set('Authorization', bearer());
    expect(res.status).toBe(400);
  });

  it('401 with no session, nothing written', async () => {
    const res = await request(app.getHttpServer())
      .post(`${BASE}/uploads`)
      .attach('image', JPG, { filename: 'a.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(401);
    expect(await written()).toEqual([]);
  });

  it('403 for an account under a content ban, nothing written', async () => {
    const res = await upload(JPG, 'image/jpeg', bearer(BANNED));
    expect(res.status).toBe(403);
    expect(await written()).toEqual([]);
  });

  describe('POST posts — place and mediaUrl in the DTO', () => {
    const post = (body: object) =>
      request(app.getHttpServer())
        .post(`${BASE}/posts`)
        .set('Authorization', bearer())
        .send({ uuid: PLAYER, ...body });

    it('accepts a place and passes only the session uuid as author', async () => {
      const res = await post({ text: 'Aquí', place: PLACE });
      expect(res.status).toBe(201);
      expect(rooker.createPost.mock.calls[0][0]).toMatchObject({
        uuid: PLAYER,
        place: PLACE,
      });
    });

    it('accepts a place with no name', async () => {
      const { name: _name, ...noName } = PLACE;
      expect((await post({ place: noName })).status).toBe(201);
    });

    it.each([
      ['name over 40 chars', { ...PLACE, name: 'x'.repeat(41) }],
      ['dimension over 64 chars', { ...PLACE, dimension: 'd'.repeat(65) }],
      ['float x', { ...PLACE, x: 1.5 }],
      ['x beyond the world border', { ...PLACE, x: 30000001 }],
      ['y out of range', { ...PLACE, y: 5000 }],
      ['missing z', { name: 'a', dimension: 'minecraft:the_end', x: 1, y: 2 }],
      ['unknown field', { ...PLACE, extra: 1 }],
    ])('refuses a place with %s', async (_label, place) => {
      expect((await post({ text: 'Aquí', place })).status).toBe(400);
      expect(rooker.createPost).not.toHaveBeenCalled();
    });

    it.each(['jpg', 'png', 'webp'])(
      'accepts a mediaUrl the upload returned (.%s)',
      async (ext) => {
        const url = `/uploads/rooker/6f1c2b1e-0c1e-4b0a-9a53-1f0d8f6a2c11.${ext}`;
        expect((await post({ mediaUrl: url })).status).toBe(201);
      },
    );

    it.each([
      'https://tracker.example/pixel.png',
      '//evil.example/uploads/rooker/a.jpg',
      '/uploads/furret/9.jpg',
      '/uploads/rooker/../furret/9.jpg',
      '/uploads/rooker/..',
      '/uploads/rooker/',
      // F5: only what the upload names: <uuid>.(jpg|png|webp).
      '/uploads/rooker/a.jpg',
      '/uploads/rooker/6f1c2b1e-0c1e-4b0a-9a53-1f0d8f6a2c11.gif',
      '/uploads/rooker/6f1c2b1e-0c1e-4b0a-9a53-1f0d8f6a2c11.jpg.php',
      '/uploads/rooker/6f1c2b1e-0c1e-4b0a-9a53-1f0d8f6a2c11',
    ])('refuses a mediaUrl outside /uploads/rooker/: %s (OQ7)', async (url) => {
      expect((await post({ text: 'x', mediaUrl: url })).status).toBe(400);
      expect(rooker.createPost).not.toHaveBeenCalled();
    });
  });
});

describe('RookerService.createPost — Foto and Lugar rules', () => {
  const repo = {
    createPost: jest.fn(),
    insertHashtags: jest.fn(),
    hydrate: jest.fn(),
    findPost: jest.fn(),
  };
  const notify = { reply: jest.fn(), mentions: jest.fn() };
  const service = new RookerService(
    repo as never,
    notify as never,
    {} as never,
    {} as never,
    { validate: jest.fn(), create: jest.fn() } as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repo.createPost.mockResolvedValue(5);
    repo.hydrate.mockResolvedValue([{ id: 5 }]);
  });

  const base = { uuid: PLAYER };

  it('stores a place alone as a trino, with a blank name dropped', async () => {
    await service.createPost({
      ...base,
      place: { ...PLACE, name: '   ' },
    } as never);
    expect(repo.createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        place: { dimension: 'minecraft:overworld', x: -120, y: 64, z: 310 },
        mediaUrl: null,
      }),
    );
  });

  it('place plus capture, media or battle is 400 (one attachment)', async () => {
    for (const other of [
      { captureId: 3 },
      { replayId: 4 },
      { mediaUrl: '/uploads/rooker/a.jpg' },
    ]) {
      await expect(
        service.createPost({
          ...base,
          text: 'x',
          place: PLACE,
          ...other,
        } as never),
      ).rejects.toThrow('at most one attachment');
    }
    expect(repo.createPost).not.toHaveBeenCalled();
  });

  it('an uploaded photo is saved as type media; plain text stays text', async () => {
    await service.createPost({
      ...base,
      mediaUrl: '/uploads/rooker/a.jpg',
    } as never);
    expect(repo.createPost).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'media', place: null }),
    );
    await service.createPost({ ...base, text: 'hola' } as never);
    expect(repo.createPost).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'text' }),
    );
  });
});
