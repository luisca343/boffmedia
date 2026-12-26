import {
  CanActivate,
  ExecutionContext,
  Injectable,
  INestApplication,
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { readFileSync } from 'fs';
import { mkdtemp, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { Logger } from 'nestjs-pino';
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
import { MinecraftMiddleware } from '@/minecraft.middleware';
import { FURRET_REPOSITORY_TOKEN } from './repositories/interfaces/documents.repository.token';
import { FurretIssueService } from './services/furret-issue.service';
import { ServerFeedService } from './services/server-feed.service';
import { FurretCommentsService } from './services/furret-comments.service';
import { FurretSubmissionService } from './services/furret-submission.service';
import { FurretPhotoStorageService } from './services/furret-photo-storage.service';

// The real storage writes under the uploads root; point it at a temp dir.
// `var`: AppModule is imported (and reads uploadsPath) before this line runs.
// eslint-disable-next-line no-var
var mockUploadsRoot = '';
jest.mock('@/config/paths', () => ({
  ...jest.requireActual('@/config/paths'),
  uploadsPath: (...segments: string[]) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('path').join(mockUploadsRoot ?? '', ...segments),
}));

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
  submit: jest.fn(),
  listSubmissions: jest.fn(),
  updateSubmission: jest.fn(),
  listComments: jest.fn(),
  setCommentHidden: jest.fn(),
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
    'x-test-roles': USER_ROLES.WINGULL2_FURRET,
  };
  const admin = {
    'x-test-user': '4',
    'x-test-roles': USER_ROLES.WINGULL2_ADMIN,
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

    it('delegates for WINGULL2_FURRET and WINGULL2_ADMIN', async () => {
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

    describe('poster and quiz', () => {
      const quiz = () => ({
        title: 'Test',
        questions: [1, 2, 3].map((n) => ({
          text: `Q${n}`,
          options: ['a', 'b', 'c'],
        })),
        results: ['a', 'b', 'c'].map((letter) => ({
          letter,
          title: `T${letter}`,
          text: `X${letter}`,
        })),
      });
      const patch = (b: object) =>
        http().patch(`${base}/issues/5`).set(staff).send(b);

      it('delegates a full quiz and poster; null clears', async () => {
        facade.updateIssue.mockResolvedValue({ kind: 'ok', state: STATE });
        const poster = { imageUrl: '/uploads/furret/p.jpg', caption: 'C' };
        expect((await patch({ poster, quiz: quiz() })).status).toBe(200);
        expect(facade.updateIssue).toHaveBeenLastCalledWith(
          5,
          expect.objectContaining({ poster, quiz: quiz() }),
        );
        expect((await patch({ poster: null, quiz: null })).status).toBe(200);
        expect(facade.updateIssue).toHaveBeenLastCalledWith(
          5,
          expect.objectContaining({ poster: null, quiz: null }),
        );
      });

      it('400 for a malformed quiz or a bad poster url (SC-88)', async () => {
        facade.updateIssue.mockClear();
        const two = quiz();
        two.questions.pop();
        expect((await patch({ quiz: two })).status).toBe(400);
        const opts = quiz();
        opts.questions[0].options.pop();
        expect((await patch({ quiz: opts })).status).toBe(400);
        const letter = quiz();
        letter.results[0].letter = 'z';
        expect((await patch({ quiz: letter })).status).toBe(400);
        expect(
          (await patch({ poster: { imageUrl: 'javascript:alert(1)' } })).status,
        ).toBe(400);
        expect(
          (await patch({ poster: { imageUrl: 'http://example.com/a.jpg' } }))
            .status,
        ).toBe(400);
        expect(facade.updateIssue).not.toHaveBeenCalled();
      });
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

  describe('POST submissions (session, validation, outcomes, throttle)', () => {
    const SUBMISSION = { id: 9, kind: 'carta', status: 'pending' };
    const send = (headers: Record<string, string>, ip = '10.1.1.1') =>
      http()
        .post(`${base}/submissions`)
        .set(headers)
        .set('x-forwarded-for', ip)
        .field('kind', 'carta')
        .field('text', 'Hola Furret');

    it('401 anonymous; 403 without a linked Minecraft uuid; nothing delegated', async () => {
      expect((await send({})).status).toBe(401);
      expect((await send(noUuid)).status).toBe(403);
      expect(facade.submit).not.toHaveBeenCalled();
    });

    it('takes the sender from the session and passes kind, text and the file', async () => {
      facade.submit.mockResolvedValue({ kind: 'ok', submission: SUBMISSION });
      const res = await http()
        .post(`${base}/submissions`)
        .set(player)
        .set('x-forwarded-for', '10.1.1.2')
        .field('kind', 'foto')
        .field('text', 'El faro')
        .attach('image', Buffer.from('bytes'), {
          filename: 'x.png',
          contentType: 'image/png',
        });
      expect(res.status).toBe(201);
      expect(facade.submit).toHaveBeenCalledWith(
        UUID,
        expect.objectContaining({
          kind: 'foto',
          text: 'El faro',
          file: { buffer: Buffer.from('bytes'), mimetype: 'image/png' },
        }),
      );
    });

    it('400 for an unknown kind or a forged uuid field', async () => {
      const res = await http()
        .post(`${base}/submissions`)
        .set(player)
        .set('x-forwarded-for', '10.1.1.3')
        .field('kind', 'meme');
      expect(res.status).toBe(400);
      const forged = await http()
        .post(`${base}/submissions`)
        .set(player)
        .set('x-forwarded-for', '10.1.1.3')
        .field('kind', 'carta')
        .field('uuid', 'someone-else');
      expect(forged.status).toBe(400);
      expect(facade.submit).not.toHaveBeenCalled();
    });

    it('maps outcomes: no_issue -> 404, invalid -> 400, quota -> 409 with its code', async () => {
      facade.submit.mockResolvedValue({ kind: 'no_issue' });
      expect((await send(player, '10.1.1.4')).status).toBe(404);
      facade.submit.mockResolvedValue({ kind: 'invalid', reason: 'x' });
      expect((await send(player, '10.1.1.4')).status).toBe(400);
      facade.submit.mockRejectedValue(
        new ConflictError(ApiErrorCode.FURRET_SUBMISSION_QUOTA, 'quota'),
      );
      const res = await send(player, '10.1.1.4');
      expect(res.status).toBe(409);
      expect(JSON.stringify(res.body)).toContain('FURRET_SUBMISSION_QUOTA');
    });

    it('429 on the 7th send within a minute', async () => {
      facade.submit.mockResolvedValue({ kind: 'ok', submission: SUBMISSION });
      for (let i = 0; i < 6; i++) {
        expect((await send(player, '10.7.7.7')).status).toBe(201);
      }
      expect((await send(player, '10.7.7.7')).status).toBe(429);
    });
  });

  describe('GET news/:newsId/comments and PATCH comments/:id (staff only)', () => {
    const COMMENT = { id: 4, hidden: true, hiddenAt: '2026-12-08T09:00:00Z' };

    it('GET: 401 anonymous, 403 for players and role-less accounts', async () => {
      const get = () => http().get(`${base}/news/9/comments`);
      expect((await get()).status).toBe(401);
      expect((await get().set(roleless)).status).toBe(403);
      expect((await get().set(player)).status).toBe(403);
      expect(facade.listComments).not.toHaveBeenCalled();
    });

    it('GET: WINGULL2_FURRET and WINGULL2_ADMIN get the staff-inclusive list', async () => {
      facade.listComments.mockResolvedValue([COMMENT]);
      const res = await http().get(`${base}/news/9/comments`).set(staff);
      expect(res.status).toBe(200);
      expect(res.body).toEqual([COMMENT]);
      expect(facade.listComments).toHaveBeenCalledWith(9);
      expect(
        (await http().get(`${base}/news/9/comments`).set(admin)).status,
      ).toBe(200);
    });

    it('PATCH: 401 anonymous, 403 for players and role-less accounts; nothing delegated', async () => {
      const patch = () => http().patch(`${base}/comments/4`);
      const body = { hidden: true };
      expect((await patch().send(body)).status).toBe(401);
      expect((await patch().set(roleless).send(body)).status).toBe(403);
      expect((await patch().set(player).send(body)).status).toBe(403);
      expect(facade.setCommentHidden).not.toHaveBeenCalled();
    });

    it('PATCH: staff hide and restore, stamped with the session user id', async () => {
      facade.setCommentHidden.mockResolvedValue({
        kind: 'ok',
        comment: COMMENT,
      });
      const patch = (h: Record<string, string>, b: object) =>
        http().patch(`${base}/comments/4`).set(h).send(b);
      expect((await patch(staff, { hidden: true })).status).toBe(200);
      expect(facade.setCommentHidden).toHaveBeenLastCalledWith(4, true, 5);
      expect((await patch(admin, { hidden: false })).status).toBe(200);
      expect(facade.setCommentHidden).toHaveBeenLastCalledWith(4, false, 4);
    });

    it('PATCH: 400 without a boolean `hidden`; unknown id -> 404', async () => {
      const patch = (b: object) =>
        http().patch(`${base}/comments/4`).set(staff).send(b);
      expect((await patch({})).status).toBe(400);
      expect((await patch({ hidden: 'yes' })).status).toBe(400);
      expect(facade.setCommentHidden).not.toHaveBeenCalled();
      facade.setCommentHidden.mockResolvedValue({ kind: 'not_found' });
      expect((await patch({ hidden: true })).status).toBe(404);
    });
  });

  describe('GET / PATCH submissions (staff only)', () => {
    it('GET: 401 anonymous, 403 for players and role-less accounts', async () => {
      const get = () => http().get(`${base}/submissions?kind=foto`);
      expect((await get()).status).toBe(401);
      expect((await get().set(roleless)).status).toBe(403);
      expect((await get().set(player)).status).toBe(403);
      expect(facade.listSubmissions).not.toHaveBeenCalled();
    });

    it('GET: WINGULL2_FURRET and WINGULL2_ADMIN list; issue defaults to latest', async () => {
      facade.listSubmissions.mockResolvedValue([]);
      expect(
        (await http().get(`${base}/submissions?kind=foto`).set(staff)).status,
      ).toBe(200);
      expect(facade.listSubmissions).toHaveBeenCalledWith('latest', 'foto');
      expect(
        (await http().get(`${base}/submissions?kind=carta&issue=5`).set(admin))
          .status,
      ).toBe(200);
      expect(facade.listSubmissions).toHaveBeenCalledWith(5, 'carta');
    });

    it('GET: 400 without or with an invalid kind, or a bad issue', async () => {
      const get = (qs: string) =>
        http().get(`${base}/submissions${qs}`).set(staff);
      expect((await get('')).status).toBe(400);
      expect((await get('?kind=otro')).status).toBe(400);
      expect((await get('?kind=foto&issue=abc')).status).toBe(400);
    });

    it('PATCH: 401 / 403 refusals; staff delegate', async () => {
      const patch = () => http().patch(`${base}/submissions/9`);
      const body = { status: 'winner' };
      expect((await patch().send(body)).status).toBe(401);
      expect((await patch().set(player).send(body)).status).toBe(403);
      expect((await patch().set(roleless).send(body)).status).toBe(403);
      expect(facade.updateSubmission).not.toHaveBeenCalled();

      facade.updateSubmission.mockResolvedValue({
        kind: 'ok',
        submission: { id: 9 },
      });
      expect((await patch().set(staff).send(body)).status).toBe(200);
      expect(facade.updateSubmission).toHaveBeenCalledWith(9, {
        status: 'winner',
        reply: undefined,
      });
    });

    it('PATCH: 400 for an unknown status or a reply over 160', async () => {
      const patch = (b: object) =>
        http().patch(`${base}/submissions/9`).set(staff).send(b);
      expect((await patch({ status: 'banned' })).status).toBe(400);
      expect((await patch({ reply: 'x'.repeat(161) })).status).toBe(400);
      expect(facade.updateSubmission).not.toHaveBeenCalled();
    });

    it('PATCH: not_found -> 404, invalid -> 400, limit -> 409 FURRET_LIMIT_REACHED', async () => {
      const patch = () =>
        http()
          .patch(`${base}/submissions/9`)
          .set(staff)
          .send({ status: 'finalist' });
      facade.updateSubmission.mockResolvedValue({ kind: 'not_found' });
      expect((await patch()).status).toBe(404);
      facade.updateSubmission.mockResolvedValue({
        kind: 'invalid',
        reason: 'x',
      });
      expect((await patch()).status).toBe(400);
      facade.updateSubmission.mockRejectedValue(
        new ConflictError(ApiErrorCode.FURRET_LIMIT_REACHED, 'limit'),
      );
      const res = await patch();
      expect(res.status).toBe(409);
      expect(JSON.stringify(res.body)).toContain('FURRET_LIMIT_REACHED');
    });
  });
});

// ---------------------------------------------------------------------------
// Multipart through the REAL MinecraftMiddleware configuration (AppModule's own
// .exclude list, replayed) and the REAL service + storage, over a temp dir.
// ---------------------------------------------------------------------------

/** Reads the production MinecraftMiddleware exclude list out of app.module.ts
 *  (importing AppModule would load the whole app), so the test applies the real
 *  entries, not a copy. */
function productionMinecraftExclusions(): {
  path: string;
  method: RequestMethod;
}[] {
  const source = readFileSync(
    join(__dirname, '../../../app.module.ts'),
    'utf8',
  );
  const start = source.indexOf('.apply(MinecraftMiddleware)');
  const end = source.indexOf(".forRoutes('/smartrotom/')", start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  const entries = [
    ...source
      .slice(start, end)
      .matchAll(
        /\{\s*path:\s*'([^']+)',\s*method:\s*RequestMethod\.(\w+),?\s*\}/g,
      ),
  ].map((m) => ({
    path: m[1],
    method: RequestMethod[m[2] as keyof typeof RequestMethod],
  }));
  return entries;
}

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const GIF = Buffer.from('GIF89a\u0001\u0000', 'latin1');
const SCRIPT = Buffer.from('<?php system($_GET["c"]); ?>', 'utf8');

const realRepo = {
  findLatestPublishedIssue: jest.fn(),
  withIssueLock: jest.fn(),
};
const lockOps = {
  countSubmissions: jest.fn(),
  insertSubmission: jest.fn(),
  updateSubmission: jest.fn(),
  findSubmission: jest.fn(),
};

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
  controllers: [FurretController],
  providers: [
    FurretFacadeService,
    FurretSubmissionService,
    FurretPhotoStorageService,
    { provide: FURRET_REPOSITORY_TOKEN, useValue: realRepo },
    { provide: FurretIssueService, useValue: {} },
    { provide: ServerFeedService, useValue: {} },
    { provide: FurretCommentsService, useValue: {} },
    { provide: Logger, useValue: { log: jest.fn() } },
    Reflector,
    { provide: APP_GUARD, useClass: FakeJwtGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
class MultipartTestModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(MinecraftMiddleware)
      .exclude(...productionMinecraftExclusions())
      .forRoutes('/smartrotom/');
  }
}

describe('POST furret/submissions: multipart through the real middleware config', () => {
  let app: INestApplication;
  const base = '/smartrotom/documents/furret';
  const player = { 'x-test-user': '7', 'x-test-uuid': UUID };

  const written = async () => {
    try {
      return await readdir(join(mockUploadsRoot, 'furret'));
    } catch {
      return [];
    }
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [MultipartTestModule],
    }).compile();
    app = moduleRef.createNestApplication();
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

  beforeEach(async () => {
    jest.resetAllMocks();
    mockUploadsRoot = await mkdtemp(join(tmpdir(), 'furret-int-'));
    realRepo.findLatestPublishedIssue.mockResolvedValue(5);
    realRepo.withIssueLock.mockImplementation((_i, _o, work) =>
      work(null, lockOps),
    );
    lockOps.countSubmissions.mockResolvedValue(0);
    lockOps.insertSubmission.mockResolvedValue(9);
    lockOps.findSubmission.mockImplementation(async (id: number) => ({
      id,
      issue: 5,
      kind: 'foto',
      userUuid: UUID,
      username: 'Steve',
      imageUrl: '/uploads/furret/9.jpg',
      text: null,
      reply: null,
      status: 'pending',
      createdAt: new Date(),
    }));
  });

  afterEach(async () => {
    await rm(mockUploadsRoot, { recursive: true, force: true });
  });

  const http = () => request(app.getHttpServer());
  const photo = (buffer: Buffer, contentType: string, ip: string) =>
    http()
      .post(`${base}/submissions`)
      .set(player)
      .set('x-forwarded-for', ip)
      .field('kind', 'foto')
      .attach('image', buffer, { filename: 'shot.png', contentType });

  it('app.module.ts excludes exactly POST furret/submissions from the tripwire', () => {
    expect(productionMinecraftExclusions()).toContainEqual({
      path: 'smartrotom/documents/furret/submissions',
      method: RequestMethod.POST,
    });
  });

  it('the middleware is really in the chain: a JSON write without `server` is 403', async () => {
    const res = await http()
      .patch(`${base}/submissions/9`)
      .set({ 'x-test-user': '5', 'x-test-roles': USER_ROLES.WINGULL2_FURRET })
      .send({ status: 'winner' });
    expect(res.status).toBe(403);
  });

  it('a multipart photo (no `server` field) passes the middleware and lands under uploads/furret/<id>.jpg', async () => {
    const res = await photo(JPG, 'image/jpeg', '10.2.0.1');
    expect(res.status).toBe(201);
    expect(await written()).toEqual(['9.jpg']);
  });

  it('SC-80: a gif is refused and nothing is written', async () => {
    const res = await photo(GIF, 'image/gif', '10.2.0.2');
    expect(res.status).toBe(400);
    expect(await written()).toEqual([]);
    expect(realRepo.withIssueLock).not.toHaveBeenCalled();
  });

  it('SC-80: a script renamed .png is refused and nothing is written', async () => {
    const res = await photo(SCRIPT, 'image/png', '10.2.0.3');
    expect(res.status).toBe(400);
    expect(await written()).toEqual([]);
    expect(realRepo.withIssueLock).not.toHaveBeenCalled();
  });

  it('SC-80: 12 MB is refused with 413 and nothing is written', async () => {
    const big = Buffer.concat([JPG, Buffer.alloc(12 * 1024 * 1024)]);
    const res = await photo(big, 'image/jpeg', '10.2.0.4');
    expect(res.status).toBe(413);
    expect(await written()).toEqual([]);
    expect(realRepo.withIssueLock).not.toHaveBeenCalled();
  });

  it('a photo without an image is 400', async () => {
    const res = await http()
      .post(`${base}/submissions`)
      .set(player)
      .set('x-forwarded-for', '10.2.0.5')
      .field('kind', 'foto');
    expect(res.status).toBe(400);
  });
});
