import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');

const JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';
const STAFF_UUID = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';

jest.mock('@/config/env', () => ({
  get env() {
    return { TERAS_API_TOKEN: 'teras-server-token', JWT_SECRET };
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { MisionesEventsController } =
  require('./misiones-events.controller') as typeof import('./misiones-events.controller');
const { MisionesEventsService } =
  require('./misiones-events.service') as typeof import('./misiones-events.service');
const { MISIONES_EVENTS_REPOSITORY_TOKEN } =
  require('./repositories/interfaces/misiones-events.repository.interface') as typeof import('./repositories/interfaces/misiones-events.repository.interface');
const { UserQuestService } =
  require('../services/user.quest.service') as typeof import('../services/user.quest.service');
const { QuestCacheService } =
  require('../services/quest.cache.service') as typeof import('../services/quest.cache.service');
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

const repository = {
  create: jest.fn(),
  update: jest.fn(),
  close: jest.fn(),
  findById: jest.fn(),
  findOpen: jest.fn(),
  findAll: jest.fn(),
  findOverlappingQuests: jest.fn(),
};

const BASE = '/smartrotom/misiones/events';
const VALID = {
  title: '  Cosecha de otoño ',
  description: 'Recoge lo que sembraste',
  opensAt: '2026-12-10T10:00:00.000Z',
  closesAt: '2026-12-17T10:00:00.000Z',
  questIds: [1, 2],
};
const ROW = {
  id: 7,
  title: 'Cosecha de otoño',
  description: '',
  opensAt: new Date('2026-12-10T10:00:00.000Z'),
  closesAt: new Date('2026-12-17T10:00:00.000Z'),
  closed: false,
  questIds: [1, 2],
  createdAt: new Date('2026-12-09T10:00:00.000Z'),
};

/**
 * Who may call the event routes, plus the validation that guards what staff can save.
 * The real global `JwtAuthGuard`, `RolesGuard`, a passport JWT strategy and the real
 * service and DTO pipe run; only the repository and the quest cache are fake.
 */
describe('MisionesEventsController — guards and validation', () => {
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
      controllers: [MisionesEventsController],
      providers: [
        MisionesEventsService,
        {
          provide: UserQuestService,
          useValue: { getUserQuests: async () => ({ quests: [{ id: 1 }] }) },
        },
        { provide: MISIONES_EVENTS_REPOSITORY_TOKEN, useValue: repository },
        {
          provide: QuestCacheService,
          useValue: {
            getQuestSystemData: jest.fn().mockResolvedValue({
              quests: [{ id: 1 }, { id: 2 }, { id: 3 }],
            }),
          },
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
    Object.values(repository).forEach((fn) => fn.mockReset());
    repository.findAll.mockResolvedValue([ROW]);
    repository.findOpen.mockResolvedValue([]);
    repository.findById.mockResolvedValue(ROW);
    repository.create.mockResolvedValue(7);
    repository.update.mockResolvedValue(true);
    repository.close.mockResolvedValue(true);
    repository.findOverlappingQuests.mockResolvedValue([]);
  });

  const token = (roles: string[], mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles, mcUuid });
  const staff = () => `Bearer ${token(['WINGULL2_ADMIN'], STAFF_UUID)}`;
  const player = () => `Bearer ${token([], STAFF_UUID)}`;
  const http = () => request(app.getHttpServer());

  describe('who may call', () => {
    const staffRoutes: [string, string, string][] = [
      ['get', BASE, 'list all'],
      ['post', BASE, 'create'],
      ['patch', `${BASE}/7`, 'edit'],
      ['post', `${BASE}/7/close`, 'close'],
    ];

    it.each(staffRoutes)('%s %s (%s): signed out is 401', async (m, path) => {
      await (http() as any)[m](path).send(VALID).expect(401);
      expect(repository.create).not.toHaveBeenCalled();
      expect(repository.update).not.toHaveBeenCalled();
      expect(repository.close).not.toHaveBeenCalled();
    });

    it.each(staffRoutes)(
      '%s %s (%s): a non-staff player is 403',
      async (m, path) => {
        await (http() as any)
          [m](path)
          .set('Authorization', player())
          .send(VALID)
          .expect(403);
        expect(repository.create).not.toHaveBeenCalled();
        expect(repository.update).not.toHaveBeenCalled();
        expect(repository.close).not.toHaveBeenCalled();
      },
    );

    it('limits open events to the caller’s visible quests', async () => {
      repository.findOpen.mockResolvedValue([ROW, { ...ROW, questIds: [2] }]);
      await http().get(`${BASE}/open`).expect(401);
      const res = await http()
        .get(`${BASE}/open`)
        .set('Authorization', player())
        .expect(200);
      expect(res.body.data ?? res.body).toEqual([
        expect.objectContaining({ questIds: [1] }),
      ]);
    });

    it('create stamps the staff member own uuid and refuses an account with no linked player (403)', async () => {
      await http()
        .post(BASE)
        .set('Authorization', staff())
        .send(VALID)
        .expect(201);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Cosecha de otoño' }),
        [1, 2],
        STAFF_UUID,
      );

      repository.create.mockClear();
      await http()
        .post(BASE)
        .set('Authorization', `Bearer ${token(['WINGULL2_ADMIN'], undefined)}`)
        .send(VALID)
        .expect(403);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('validation (400, nothing saved)', () => {
    const post = (body: object) =>
      http().post(BASE).set('Authorization', staff()).send(body);

    it.each([
      ['empty title', { ...VALID, title: '   ' }, 'title'],
      ['title over 80', { ...VALID, title: 'x'.repeat(81) }, 'title'],
      [
        'description over 500',
        { ...VALID, description: 'x'.repeat(501) },
        'description',
      ],
      ['opensAt not a date', { ...VALID, opensAt: 'mañana' }, 'opensAt'],
      [
        'closesAt before opensAt',
        { ...VALID, opensAt: VALID.closesAt, closesAt: VALID.opensAt },
        'closesAt',
      ],
      [
        'closesAt equal to opensAt',
        { ...VALID, closesAt: VALID.opensAt },
        'closesAt',
      ],
      ['empty questIds', { ...VALID, questIds: [] }, 'questIds'],
      ['duplicate questIds', { ...VALID, questIds: [1, 1] }, 'questIds'],
      ['non-integer questIds', { ...VALID, questIds: [1.5] }, 'questIds'],
      ['unlisted field', { ...VALID, createdByUuid: 'x' }, 'createdByUuid'],
    ])('%s', async (_name, body, field) => {
      const res = await post(body).expect(400);
      expect(JSON.stringify(res.body)).toContain(field);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('unknown quest ids name the ids', async () => {
      const res = await post({ ...VALID, questIds: [1, 99, 100] }).expect(400);
      expect(res.body.code).toBe('MISIONES_EVENT_QUESTS_UNKNOWN');
      expect(JSON.stringify(res.body)).toContain('99, 100');
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('a quest already in another open event with overlapping dates names the quest ids', async () => {
      repository.findOverlappingQuests.mockResolvedValue([
        { questId: 2, eventId: 3, title: 'Otro evento' },
      ]);
      const res = await post(VALID).expect(409);
      expect(res.body.code).toBe('MISIONES_EVENT_QUESTS_OVERLAP');
      expect(JSON.stringify(res.body)).toContain('quests 2');
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('accepts a valid body, trimming the title and defaulting the description', async () => {
      await post({ ...VALID, description: undefined }).expect(201);
      expect(repository.create).toHaveBeenCalledWith(
        {
          title: 'Cosecha de otoño',
          description: '',
          opensAt: new Date(VALID.opensAt),
          closesAt: new Date(VALID.closesAt),
        },
        [1, 2],
        STAFF_UUID,
      );
    });
  });

  describe('edit and close', () => {
    it('edit excludes the event itself from the overlap check and replaces the quest set', async () => {
      await http()
        .patch(`${BASE}/7`)
        .set('Authorization', staff())
        .send({ ...VALID, questIds: [3] })
        .expect(200);
      expect(repository.findOverlappingQuests).toHaveBeenCalledWith(
        [3],
        new Date(VALID.opensAt),
        new Date(VALID.closesAt),
        7,
      );
      expect(repository.update).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ title: 'Cosecha de otoño' }),
        [3],
      );
    });

    it('edit and close of an unknown id are 404', async () => {
      repository.findById.mockResolvedValue(null);
      repository.close.mockResolvedValue(false);
      const edit = await http()
        .patch(`${BASE}/99`)
        .set('Authorization', staff())
        .send(VALID)
        .expect(404);
      const close = await http()
        .post(`${BASE}/99/close`)
        .set('Authorization', staff())
        .expect(404);
      expect(edit.body.code).toBe('MISIONES_EVENT_NOT_FOUND');
      expect(close.body.code).toBe('MISIONES_EVENT_NOT_FOUND');
    });

    it('close marks the event closed', async () => {
      await http()
        .post(`${BASE}/7/close`)
        .set('Authorization', staff())
        .expect(201);
      expect(repository.close).toHaveBeenCalledWith(7);
    });
  });
});
