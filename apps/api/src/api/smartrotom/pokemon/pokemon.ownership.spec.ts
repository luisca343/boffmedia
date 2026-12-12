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
const { PokemonController } =
  require('./pokemon.controller') as typeof import('./pokemon.controller');
const { PokemonFacadeService } =
  require('./pokemon.facade.service') as typeof import('./pokemon.facade.service');
const { WingullFacadeService } =
  require('../wingull/wingull.facade.service') as typeof import('../wingull/wingull.facade.service');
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

const pokemonFacade = {
  registerPokemon: jest.fn(),
  updateDex: jest.fn(),
};
const wingullFacade = {
  updateDex: jest.fn(),
};

const SELF_OR_SERVER = [
  {
    path: 'register',
    calls: () => pokemonFacade.registerPokemon,
    body: (uuid: string) => ({
      uuid,
      pokemonId: 25,
      form: 'base',
      palette: 'none',
      status: 1,
    }),
  },
  {
    path: 'dex/update',
    calls: () => pokemonFacade.updateDex,
    body: (uuid: string) => ({ uuid, SEEN: [1], CAUGHT: [1] }),
  },
  {
    path: 'dex/sync',
    calls: () => wingullFacade.updateDex,
    body: (uuid: string) => ({ uuid }),
  },
];

/**
 * Before 2026-12-12 these took the uuid from the body and trusted it, so any
 * signed-in player could write another player's Pokédex. Real guards and JWT
 * strategy; only the facades are fake.
 */
describe('PokemonController — ownership', () => {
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
      controllers: [PokemonController],
      providers: [
        { provide: PokemonFacadeService, useValue: pokemonFacade },
        { provide: WingullFacadeService, useValue: wingullFacade },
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
    pokemonFacade.registerPokemon.mockResolvedValue({ success: true });
    pokemonFacade.updateDex.mockResolvedValue({ success: true });
    wingullFacade.updateDex.mockResolvedValue({ SEEN: [], CAUGHT: [] });
  });

  const sessionToken = (mcUuid?: string) =>
    jwt.sign({ sub: 1, username: 'tester', roles: [], mcUuid });

  describe.each(SELF_OR_SERVER)(
    'POST /smartrotom/pokemon/$path',
    ({ path, calls, body }) => {
      it('lets a signed-in player act on their own uuid', async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/pokemon/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_A))
          .expect(201);
        expect(calls()).toHaveBeenCalled();
      });

      it("refuses a signed-in player naming another player's uuid (403)", async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/pokemon/${path}`)
          .set('Authorization', `Bearer ${sessionToken(PLAYER_A)}`)
          .send(body(PLAYER_B))
          .expect(403);
        expect(calls()).not.toHaveBeenCalled();
      });

      it('refuses a session with no linked player (403)', async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/pokemon/${path}`)
          .set('Authorization', `Bearer ${sessionToken(undefined)}`)
          .send(body(PLAYER_A))
          .expect(403);
        expect(calls()).not.toHaveBeenCalled();
      });

      it('lets the mod server token act on any uuid', async () => {
        await request(app.getHttpServer())
          .post(`/smartrotom/pokemon/${path}`)
          .set('Authorization', `Bearer ${SERVER_TOKEN}`)
          .send(body(PLAYER_B))
          .expect(201);
        expect(calls()).toHaveBeenCalled();
      });
    },
  );
});
