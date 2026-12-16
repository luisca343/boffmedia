import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Injectable,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { PlayerController } from './player.controller';
import { PlayerFacadeService } from './player.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockFacade = {
  getStats: jest.fn(),
  getTeam: jest.fn(),
};

const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const OTHER_UUID = '0f8fad5b-d9cb-469f-a165-70867728950e';

/** Mirrors JwtAuthGuard: @Public skips auth (handler beats class, so a
 *  method-level @RequireSession() wins over the class @Public()), everything
 *  else needs a session. `x-test-uuid` stands in for the verified JWT. */
@Injectable()
class FakeJwtGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }
    const req = ctx.switchToHttp().getRequest();
    const uuid = req.headers['x-test-uuid'];
    if (!uuid) throw new UnauthorizedException();
    req.user = { userId: 1, username: 'tester', roles: [], mcUuid: uuid };
    return true;
  }
}

describe('PlayerController — integration (auth, ValidationPipe, GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PlayerController],
      providers: [
        { provide: PlayerFacadeService, useValue: mockFacade },
        ResponseInterceptor,
        Reflector,
        // Production: JwtAuthGuard is the first global guard.
        { provide: APP_GUARD, useClass: FakeJwtGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as any));
    app.useGlobalInterceptors(new ResponseInterceptor(new Reflector()));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  // ── POST /smartrotom/player/stats ─────────────────────────────────────────

  describe('POST /smartrotom/player/stats', () => {
    it('returns stats for valid uuid to an anonymous caller', async () => {
      mockFacade.getStats.mockResolvedValue({ level: 42, kills: 10 });
      const res = await request(app.getHttpServer())
        .post('/smartrotom/player/stats')
        .send({ uuid: VALID_UUID });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.getStats).toHaveBeenCalledWith(VALID_UUID);
      expect(res.body.data).toMatchObject({ level: 42 });
    });

    it('rejects missing uuid', async () => {
      await request(app.getHttpServer())
        .post('/smartrotom/player/stats')
        .send({})
        .expect(400);
    });

    it('rejects invalid uuid format', async () => {
      await request(app.getHttpServer())
        .post('/smartrotom/player/stats')
        .send({ uuid: 'not-a-uuid' })
        .expect(400);
    });

    it('returns 500 when facade throws', async () => {
      mockFacade.getStats.mockRejectedValue(new Error('server error'));
      await request(app.getHttpServer())
        .post('/smartrotom/player/stats')
        .send({ uuid: VALID_UUID })
        .expect(500);
    });
  });

  // ── POST /smartrotom/player/team ──────────────────────────────────────────

  describe('POST /smartrotom/player/team', () => {
    const signedIn = (uuid: string) => ({ 'x-test-uuid': uuid });

    it('rejects an anonymous caller without reading the team', async () => {
      await request(app.getHttpServer())
        .post('/smartrotom/player/team')
        .send({ uuid: VALID_UUID })
        .expect(401);
      expect(mockFacade.getTeam).not.toHaveBeenCalled();
    });

    it('returns the own team for a signed-in caller', async () => {
      mockFacade.getTeam.mockResolvedValue([{ name: 'Pikachu' }]);
      const res = await request(app.getHttpServer())
        .post('/smartrotom/player/team')
        .set(signedIn(VALID_UUID))
        .send({ uuid: VALID_UUID });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.getTeam).toHaveBeenCalledWith(VALID_UUID);
      expect(res.body.data).toHaveLength(1);
    });

    // Owner decision: the Pasaporte visitor view (signed-in only) shows
    // another trainer's party, so a session is enough — not self-only.
    it("returns another trainer's team for a signed-in visitor", async () => {
      mockFacade.getTeam.mockResolvedValue([{ name: 'Eevee' }]);
      const res = await request(app.getHttpServer())
        .post('/smartrotom/player/team')
        .set(signedIn(VALID_UUID))
        .send({ uuid: OTHER_UUID });

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.getTeam).toHaveBeenCalledWith(OTHER_UUID);
    });

    it('rejects missing uuid', async () => {
      await request(app.getHttpServer())
        .post('/smartrotom/player/team')
        .set(signedIn(VALID_UUID))
        .send({})
        .expect(400);
    });

    it('returns 500 when facade throws', async () => {
      mockFacade.getTeam.mockRejectedValue(new Error('db error'));
      await request(app.getHttpServer())
        .post('/smartrotom/player/team')
        .set(signedIn(VALID_UUID))
        .send({ uuid: VALID_UUID })
        .expect(500);
    });
  });
});
