import {
  CanActivate,
  ExecutionContext,
  Injectable,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { IS_OPTIONAL_AUTH_KEY } from '@api/_utils/decorators/optional-auth.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { FurretController } from './furret.controller';
import { FurretFacadeService } from './furret.facade.service';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

const logger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const facade = {
  getIssue: jest.fn(),
  updateIssue: jest.fn(),
  vote: jest.fn(),
};

const STATE = {
  issue: 5,
  hasPoll: true,
  question: 'Which one?',
  options: ['A', 'B'],
  open: true,
  closesAt: null,
  closed: false,
  locked: false,
  counts: [0, 0],
  total: 0,
  myVote: null,
};

/** Mirrors JwtAuthGuard: @Public skips auth, @OptionalAuth lets anonymous
 *  through, everything else needs a session. Identity comes from test headers
 *  standing in for the verified JWT. */
@Injectable()
class FakeJwtGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }
    const req = ctx.switchToHttp().getRequest();
    const id = req.headers['x-test-user'];
    if (!id) {
      if (
        this.reflector.getAllAndOverride<boolean>(IS_OPTIONAL_AUTH_KEY, targets)
      ) {
        return true;
      }
      throw new UnauthorizedException();
    }
    req.user = {
      userId: Number(id),
      roles: String(req.headers['x-test-roles'] ?? '')
        .split(',')
        .filter(Boolean),
      mcUuid: req.headers['x-test-uuid'],
    };
    return true;
  }
}

describe('FurretController (guards, validation, delegation, throttle)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
      controllers: [FurretController],
      providers: [
        { provide: FurretFacadeService, useValue: facade },
        Reflector,
        // Production: JwtAuthGuard is the first global guard, then the throttler.
        { provide: APP_GUARD, useClass: FakeJwtGuard },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(FakeJwtGuard)
      .compile();
    app = moduleRef.createNestApplication();
    // The throttler keys on req.ip; trusting the header lets one test own a key.
    app.getHttpAdapter().getInstance().set('trust proxy', true);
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
  const base = '/smartrotom/documents/furret';
  const staff = {
    'x-test-user': '5',
    'x-test-roles': USER_ROLES.ROTOM_FURRET,
  };
  const admin = {
    'x-test-user': '4',
    'x-test-roles': USER_ROLES.ROTOM_ADMIN,
  };
  const roleless = { 'x-test-user': '6', 'x-test-roles': '' };
  const player = { 'x-test-user': '7', 'x-test-uuid': UUID };
  const noUuid = { 'x-test-user': '8' };

  describe('GET issues/:issue', () => {
    it('answers anonymous callers (OptionalAuth) and passes no viewer', async () => {
      facade.getIssue.mockResolvedValue(STATE);
      const res = await http().get(`${base}/issues/5`);
      expect(res.status).toBe(200);
      expect(facade.getIssue).toHaveBeenCalledWith(5, undefined);
    });

    it('passes the viewer uuid when signed in', async () => {
      facade.getIssue.mockResolvedValue(STATE);
      await http().get(`${base}/issues/5`).set(player);
      expect(facade.getIssue).toHaveBeenCalledWith(5, UUID);
    });

    it('resolves `latest`', async () => {
      facade.getIssue.mockResolvedValue(STATE);
      await http().get(`${base}/issues/latest`);
      expect(facade.getIssue).toHaveBeenCalledWith('latest', undefined);
    });

    it('404 when the facade finds neither a row nor articles', async () => {
      facade.getIssue.mockResolvedValue(null);
      expect((await http().get(`${base}/issues/99`)).status).toBe(404);
    });

    it('400 for a non-numeric issue', async () => {
      expect((await http().get(`${base}/issues/abc`)).status).toBe(400);
      expect(facade.getIssue).not.toHaveBeenCalled();
    });
  });

  describe('PATCH issues/:issue', () => {
    const body = { question: 'Q?', options: ['A', 'B'], open: true };

    it('401 anonymous, 403 for a role-less account; nothing delegated', async () => {
      expect((await http().patch(`${base}/issues/5`).send(body)).status).toBe(
        401,
      );
      expect(
        (await http().patch(`${base}/issues/5`).set(roleless).send(body))
          .status,
      ).toBe(403);
      expect(
        (await http().patch(`${base}/issues/5`).set(player).send(body)).status,
      ).toBe(403);
      expect(facade.updateIssue).not.toHaveBeenCalled();
    });

    it('delegates for ROTOM_FURRET and ROTOM_ADMIN', async () => {
      facade.updateIssue.mockResolvedValue({ kind: 'ok', state: STATE });
      expect(
        (await http().patch(`${base}/issues/5`).set(staff).send(body)).status,
      ).toBe(200);
      expect(
        (await http().patch(`${base}/issues/5`).set(admin).send(body)).status,
      ).toBe(200);
      expect(facade.updateIssue).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ question: 'Q?', open: true }),
      );
    });

    it('409 FURRET_POLL_LOCKED reaches the client with its code', async () => {
      facade.updateIssue.mockRejectedValue(
        new ConflictError(ApiErrorCode.FURRET_POLL_LOCKED, 'locked'),
      );
      const res = await http().patch(`${base}/issues/5`).set(staff).send(body);
      expect(res.status).toBe(409);
      expect(JSON.stringify(res.body)).toContain('FURRET_POLL_LOCKED');
    });

    it('maps outcomes: no_issue -> 404, invalid -> 400', async () => {
      facade.updateIssue.mockResolvedValue({ kind: 'no_issue' });
      expect(
        (await http().patch(`${base}/issues/5`).set(staff).send(body)).status,
      ).toBe(404);
      facade.updateIssue.mockResolvedValue({ kind: 'invalid', reason: 'x' });
      expect(
        (await http().patch(`${base}/issues/5`).set(staff).send(body)).status,
      ).toBe(400);
    });

    it('400 for limits: question > 160, 1 or 5 options, option > 60', async () => {
      const patch = (b: object) =>
        http().patch(`${base}/issues/5`).set(staff).send(b);
      expect((await patch({ question: 'x'.repeat(161) })).status).toBe(400);
      expect((await patch({ options: ['A'] })).status).toBe(400);
      expect((await patch({ options: ['1', '2', '3', '4', '5'] })).status).toBe(
        400,
      );
      expect((await patch({ options: ['A', 'x'.repeat(61)] })).status).toBe(
        400,
      );
      expect(facade.updateIssue).not.toHaveBeenCalled();
    });
  });

  describe('POST issues/:issue/vote', () => {
    it('401 anonymous; 403 for a session without a linked Minecraft uuid', async () => {
      expect(
        (await http().post(`${base}/issues/5/vote`).send({ option: 0 })).status,
      ).toBe(401);
      expect(
        (
          await http()
            .post(`${base}/issues/5/vote`)
            .set(noUuid)
            .send({ option: 0 })
        ).status,
      ).toBe(403);
      expect(facade.vote).not.toHaveBeenCalled();
    });

    it('takes the voter from the session, never from the body', async () => {
      facade.vote.mockResolvedValue({ kind: 'ok', state: STATE });
      const res = await http()
        .post(`${base}/issues/5/vote`)
        .set(player)
        .send({ option: 1 });
      expect(res.status).toBe(200);
      expect(facade.vote).toHaveBeenCalledWith(5, UUID, 1);

      const forged = await http()
        .post(`${base}/issues/5/vote`)
        .set(player)
        .send({ option: 1, uuid: 'someone-else' });
      expect(forged.status).toBe(400);
    });

    it('400 for an option outside 0..3 or not an integer', async () => {
      const vote = (option: unknown) =>
        http().post(`${base}/issues/5/vote`).set(player).send({ option });
      expect((await vote(-1)).status).toBe(400);
      expect((await vote(4)).status).toBe(400);
      expect((await vote(1.5)).status).toBe(400);
      expect((await vote('0')).status).toBe(400);
    });

    it('maps outcomes: no_poll -> 404, bad_option -> 400, closed -> 409 FURRET_POLL_CLOSED', async () => {
      const vote = () =>
        http().post(`${base}/issues/5/vote`).set(player).send({ option: 0 });
      facade.vote.mockResolvedValue({ kind: 'no_poll' });
      expect((await vote()).status).toBe(404);
      facade.vote.mockResolvedValue({ kind: 'bad_option' });
      expect((await vote()).status).toBe(400);
      facade.vote.mockRejectedValue(
        new ConflictError(ApiErrorCode.FURRET_POLL_CLOSED, 'closed'),
      );
      const res = await vote();
      expect(res.status).toBe(409);
      expect(JSON.stringify(res.body)).toContain('FURRET_POLL_CLOSED');
    });

    it('429 on the 21st vote within a minute', async () => {
      facade.vote.mockResolvedValue({ kind: 'ok', state: STATE });
      const vote = () =>
        http()
          .post(`${base}/issues/6/vote`)
          .set(player)
          .set('x-forwarded-for', '10.9.9.9')
          .send({ option: 0 });
      for (let i = 0; i < 20; i++) {
        expect((await vote()).status).toBe(200);
      }
      expect((await vote()).status).toBe(429);
    });
  });
});
