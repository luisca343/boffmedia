import {
  INestApplication,
  ValidationPipe,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { NotesController } from './notes.controller';
import { NewsController } from './news.controller';
import { FoldersTagsController } from './folders-tags.controller';
import { VersionsController } from './versions.controller';
import { NewsRuleError } from './services/news.service';
import { DocumentsFacadeService } from './documents.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';

const MOCK_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

// Allow-all guard: bypasses JWT+Roles on admin endpoints for these tests
class AllowAllGuard implements CanActivate {
  canActivate(_ctx: ExecutionContext) {
    return true;
  }
}

const mockFacade: jest.Mocked<Partial<DocumentsFacadeService>> = {
  getDocumentById: jest.fn(),
  getHeldDocument: jest.fn(),
  getDocumentShares: jest.fn(),
  getTags: jest.fn(),
  toggleNoteTag: jest.fn(),
  getVersions: jest.fn(),
  snapshotVersion: jest.fn(),
  createDocument: jest.fn(),
  updateDocument: jest.fn(),
  deleteDocument: jest.fn(),
  getUserNotes: jest.fn(),
  getLinkIndex: jest.fn(),
  searchNotes: jest.fn(),
  createNoteWithUser: jest.fn(),
  saveDocument: jest.fn(),
  addNoteToUser: jest.fn(),
  removeNoteFromUser: jest.fn(),
  getAllNews: jest.fn(),
  getPublishedNews: jest.fn(),
  getFeaturedNews: jest.fn(),
  getNewsById: jest.fn(),
  getPublishedNewsById: jest.fn(),
  createNews: jest.fn(),
  updateNews: jest.fn(),
  deleteNews: jest.fn(),
  updateNewsStatus: jest.fn(),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

describe('DocumentsController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        NotesController,
        NewsController,
        FoldersTagsController,
        VersionsController,
      ],
      providers: [
        { provide: DocumentsFacadeService, useValue: mockFacade },
        { provide: Reflector, useValue: new Reflector() },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(AllowAllGuard)
      .overrideGuard(RolesGuard)
      .useClass(AllowAllGuard)
      .compile();

    app = module.createNestApplication();

    // These routes are not public: the identity that would otherwise come from

    // the URL or the body is taken from the authenticated principal.

    // This suite covers the ValidationPipe and the exception filter, so it

    // runs as a signed-in caller.

    app.use((req: any, _res: any, next: any) => {
      // `x-anonymous` models a signed-out reader on the optional-auth route.
      if (req.headers['x-anonymous']) return next();
      req.user = {
        userId: 1,

        username: 'tester',

        roles: ['BOFF_ADMIN', 'ROTOM_ADMIN'],

        mcUuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      };

      next();
    });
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

  afterAll(() => app.close());

  beforeEach(() => jest.clearAllMocks());

  // ==================== GET /smartrotom/documents/document/:id ====================

  // ── GET /smartrotom/documents/document/:id ─────────────────────────────
  describe('GET /smartrotom/documents/document/:id', () => {
    it('returns 200 and delegates to facade.getDocumentById', async () => {
      (mockFacade.getDocumentById! as jest.Mock).mockResolvedValue({
        id: 1,
        title: 'Test',
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/document/1',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getDocumentById).toHaveBeenCalledWith(1, MOCK_UUID);
    });

    it('returns 400 when id is non-numeric (ParseIntPipe)', async () => {
      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/document/abc',
      );

      expect(res.status).toBe(400);
    });

    it('serves a public note to a signed-out reader (no holder check)', async () => {
      (mockFacade.getDocumentById! as jest.Mock).mockResolvedValue({
        id: 1,
        title: 'Public',
        public: true,
      } as any);

      const res = await request(app.getHttpServer())
        .get('/smartrotom/documents/document/1')
        .set('x-anonymous', '1');

      expect(res.status).toBe(200);
      expect(mockFacade.getDocumentById).toHaveBeenCalledWith(1, undefined);
      expect(mockFacade.getHeldDocument).not.toHaveBeenCalled();
    });
  });

  // ==================== SEC1: holder-only sites ====================

  describe('holder-only routes prove the caller holds the note (SEC1)', () => {
    const sites: Array<{
      name: string;
      call: () => PromiseLike<{ status: number }>;
      guarded: () => jest.Mock;
      setup?: () => void;
    }> = [
      {
        name: 'GET document/:id/shares',
        call: () =>
          request(app.getHttpServer()).get('/smartrotom/documents/document/7/shares'),
        guarded: () => mockFacade.getDocumentShares as jest.Mock,
      },
      {
        name: 'POST note/user',
        call: () =>
          request(app.getHttpServer())
            .post('/smartrotom/documents/note/user')
            .send({ documentId: 7, uuid: '11111111-2222-3333-4444-555555555555' }),
        guarded: () => mockFacade.addNoteToUser as jest.Mock,
      },
      {
        name: 'DELETE note/user',
        call: () =>
          request(app.getHttpServer())
            .delete('/smartrotom/documents/note/user')
            .send({ documentId: 7, uuid: '11111111-2222-3333-4444-555555555555' }),
        guarded: () => mockFacade.removeNoteFromUser as jest.Mock,
      },
      {
        name: 'POST document/:id/tag/:tagId',
        call: () =>
          request(app.getHttpServer()).post('/smartrotom/documents/document/7/tag/3'),
        guarded: () => mockFacade.getTags as jest.Mock,
      },
      {
        name: 'GET document/:id/versions',
        call: () =>
          request(app.getHttpServer()).get('/smartrotom/documents/document/7/versions'),
        guarded: () => mockFacade.getVersions as jest.Mock,
      },
      {
        name: 'POST document/:id/versions',
        call: () =>
          request(app.getHttpServer())
            .post('/smartrotom/documents/document/7/versions')
            .send({ label: 'x' }),
        guarded: () => mockFacade.snapshotVersion as jest.Mock,
      },
    ];

    it.each(sites.map((s) => [s.name, s] as const))(
      '%s: 403 for a non-holder, and nothing behind the check runs',
      async (_name, site) => {
        (mockFacade.getHeldDocument as jest.Mock).mockRejectedValue(
          new ForbiddenException('Esta nota no te pertenece'),
        );

        const res = await site.call();

        expect(res.status).toBe(403);
        expect(mockFacade.getHeldDocument).toHaveBeenCalledWith(7, MOCK_UUID);
        expect(mockFacade.getDocumentById).not.toHaveBeenCalled();
        expect(site.guarded()).not.toHaveBeenCalled();
      },
    );

    it('a holder passes the check on GET document/:id/shares (200)', async () => {
      (mockFacade.getHeldDocument as jest.Mock).mockResolvedValue({ id: 7 });
      (mockFacade.getDocumentShares as jest.Mock).mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/document/7/shares',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getHeldDocument).toHaveBeenCalledWith(7, MOCK_UUID);
    });

    it('a holder passes the check on GET document/:id/versions (200)', async () => {
      (mockFacade.getHeldDocument as jest.Mock).mockResolvedValue({ id: 7 });
      (mockFacade.getVersions as jest.Mock).mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/document/7/versions',
      );

      expect(res.status).toBe(200);
    });
  });

  // ==================== POST /smartrotom/documents/document ====================

  // ── POST /smartrotom/documents/document ────────────────────────────────
  describe('POST /smartrotom/documents/document', () => {
    it('returns 201 and creates a note owned by the caller', async () => {
      (mockFacade.createNoteWithUser! as jest.Mock).mockResolvedValue({
        id: 1,
        success: true,
      } as any);
      (mockFacade.getDocumentById! as jest.Mock).mockResolvedValue({
        id: 1,
        title: 'My Doc',
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/document')
        .send({ title: 'My Doc', content: 'Hello world', type: 1 });

      expect(res.status).toBe(201);
      // The note is created FOR the caller: the uuid comes from the session,
      // and the route does not accept one in the body.
      expect(mockFacade.createNoteWithUser).toHaveBeenCalledWith({
        title: 'My Doc',
        content: 'Hello world',
        type: 1,
        uuid: MOCK_UUID,
      });
    });

    it('returns 400 when title is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/document')
        .send({ content: 'Hello', type: 1 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when type is negative (Min 0 fails on negative)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/document')
        .send({ title: 'Doc', content: 'Hello', type: -1 });

      expect(res.status).toBe(400);
    });
  });

  // ==================== PUT /smartrotom/documents/document/:id ====================

  // ── PUT /smartrotom/documents/document/:id ─────────────────────────────
  describe('PUT /smartrotom/documents/document/:id', () => {
    it('returns 200 and delegates to facade.updateDocument', async () => {
      (mockFacade.updateDocument! as jest.Mock).mockResolvedValue({
        id: 1,
        title: 'Updated',
      } as any);

      const res = await request(app.getHttpServer())
        .put('/smartrotom/documents/document/1')
        .send({ title: 'Updated' });

      expect(res.status).toBe(200);
      expect(mockFacade.updateDocument).toHaveBeenCalledWith(1, MOCK_UUID, {
        title: 'Updated',
      });
    });

    it('returns 400 when id is non-numeric (ParseIntPipe)', async () => {
      const res = await request(app.getHttpServer())
        .put('/smartrotom/documents/document/abc')
        .send({ title: 'Updated' });

      expect(res.status).toBe(400);
    });
  });

  // ==================== DELETE /smartrotom/documents/document/:id ====================

  // ── DELETE /smartrotom/documents/document/:id ──────────────────────────
  describe('DELETE /smartrotom/documents/document/:id', () => {
    it('returns 200 and delegates to facade.deleteDocument', async () => {
      (mockFacade.deleteDocument! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer()).delete(
        '/smartrotom/documents/document/1',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.deleteDocument).toHaveBeenCalledWith(1, MOCK_UUID);
    });
  });

  // ── GET /smartrotom/documents/notes ────────────────────────────────────
  // The listing routes lost their `:uuid` / body uuid entirely: the owner is
  // the session. `POST /notes { uuid }` and the legacy `GET /all/:uuid` are
  // gone, because both let a caller name whose notes to read.
  describe('GET /smartrotom/documents/notes', () => {
    it("returns 200 and lists the CALLER's notes", async () => {
      (mockFacade.getUserNotes! as jest.Mock).mockResolvedValue([] as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/notes',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getUserNotes).toHaveBeenCalledWith(MOCK_UUID);
    });
  });

  describe('GET /smartrotom/documents/index', () => {
    it('is session scoped and not shadowed by a param route', async () => {
      (mockFacade.getLinkIndex as jest.Mock).mockResolvedValue([
        { id: 1, links: ['Ruta 3'], snippet: 'x' },
      ]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/index',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getLinkIndex).toHaveBeenCalledWith(MOCK_UUID);
      expect(JSON.stringify(res.body)).toContain('Ruta 3');
    });
  });

  describe('GET /smartrotom/documents/search', () => {
    it('searches as the caller and finds a body-only word', async () => {
      (mockFacade.searchNotes as jest.Mock).mockResolvedValue([
        { id: 5, title: 'Compras', snippet: 'hay pociones', matchStart: 4, matchLength: 8 },
      ]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/search?q=pociones',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.searchNotes).toHaveBeenCalledWith(MOCK_UUID, 'pociones');
      expect(JSON.stringify(res.body)).toContain('Compras');
    });

    it('a uuid in the query never replaces the session', async () => {
      (mockFacade.searchNotes as jest.Mock).mockResolvedValue([]);
      await request(app.getHttpServer()).get(
        '/smartrotom/documents/search?q=ab&uuid=other',
      );
      expect(mockFacade.searchNotes).not.toHaveBeenCalledWith(
        'other',
        expect.anything(),
      );
    });

    it.each(['', 'a', 'x'.repeat(65)])('rejects q of length %#', async (q) => {
      (mockFacade.searchNotes as jest.Mock).mockClear();
      const res = await request(app.getHttpServer()).get(
        `/smartrotom/documents/search?q=${q}`,
      );
      expect(res.status).toBe(400);
      expect(mockFacade.searchNotes).not.toHaveBeenCalled();
    });
  });

  describe('removed legacy routes', () => {
    it('no longer serves GET /smartrotom/documents/all/:uuid', async () => {
      const res = await request(app.getHttpServer()).get(
        `/smartrotom/documents/all/${MOCK_UUID}`,
      );

      expect(res.status).toBe(404);
    });
  });

  // ==================== POST /smartrotom/documents/create ====================

  // ── POST /smartrotom/documents/create ──────────────────────────────────
  describe('POST /smartrotom/documents/create', () => {
    it('returns 201 and delegates to facade.createNoteWithUser', async () => {
      (mockFacade.createNoteWithUser! as jest.Mock).mockResolvedValue({
        noteId: 1,
        relationId: 2,
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/create')
        .send({ title: 'Note', content: 'Body', type: 0 });

      expect(res.status).toBe(201);
      expect(mockFacade.createNoteWithUser).toHaveBeenCalledWith({
        title: 'Note',
        content: 'Body',
        type: 0,
        uuid: MOCK_UUID,
      });
    });
  });

  // ==================== POST /smartrotom/documents/save/:id ====================

  // ── POST /smartrotom/documents/save/:id ────────────────────────────────
  describe('POST /smartrotom/documents/save/:id', () => {
    it('returns 201 and delegates to facade.saveDocument', async () => {
      (mockFacade.saveDocument! as jest.Mock).mockResolvedValue({
        id: 1,
        created: false,
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/save/1')
        .send({ title: 'My Note', content: 'Updated content', type: 1 });

      expect(res.status).toBe(201);
      expect(mockFacade.saveDocument).toHaveBeenCalledWith(
        1,
        MOCK_UUID,
        'My Note',
        'Updated content',
        1,
      );
    });

    it('returns 400 when id is non-numeric (ParseIntPipe)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/save/abc')
        .send({ title: 'x', content: 'y', type: 0 });

      expect(res.status).toBe(400);
    });
  });

  // ==================== POST /smartrotom/documents/note/user ====================

  // ── POST /smartrotom/documents/note/user ───────────────────────────────
  describe('POST /smartrotom/documents/note/user', () => {
    it('returns 201 and delegates to facade.addNoteToUser', async () => {
      (mockFacade.addNoteToUser! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/note/user')
        .send({ documentId: 1, uuid: MOCK_UUID });

      expect(res.status).toBe(201);
      expect(mockFacade.addNoteToUser).toHaveBeenCalledWith(1, MOCK_UUID);
    });

    it('returns 400 when documentId is below Min(1)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/note/user')
        .send({ documentId: 0, uuid: MOCK_UUID });

      expect(res.status).toBe(400);
    });
  });

  // ==================== DELETE /smartrotom/documents/note/user ====================

  // ── DELETE /smartrotom/documents/note/user ─────────────────────────────
  describe('DELETE /smartrotom/documents/note/user', () => {
    it('returns 200 and delegates to facade.removeNoteFromUser', async () => {
      (mockFacade.removeNoteFromUser! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer())
        .delete('/smartrotom/documents/note/user')
        .send({ documentId: 1, uuid: MOCK_UUID });

      expect(res.status).toBe(200);
      expect(mockFacade.removeNoteFromUser).toHaveBeenCalledWith(1, MOCK_UUID);
    });
  });

  // ==================== GET /smartrotom/documents/news ====================

  // ── GET /smartrotom/documents/news ─────────────────────────────────────
  describe('GET /smartrotom/documents/news', () => {
    // This route is @Public() and published-only, unconditionally. Falling
    // through to getAllNews() without `published=true` would make the insecure
    // branch the DEFAULT and serve drafts to anonymous readers. Drafts live
    // behind GET news/all.
    it('returns published news only, and never reaches getAllNews', async () => {
      (mockFacade.getPublishedNews! as jest.Mock).mockResolvedValue({
        total: 0,
        news: [],
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/news',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getPublishedNews).toHaveBeenCalled();
      expect(mockFacade.getAllNews).not.toHaveBeenCalled();
    });

    it('ignores a published=false query rather than honouring it', async () => {
      (mockFacade.getPublishedNews! as jest.Mock).mockResolvedValue({
        total: 0,
        news: [],
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/news?published=false',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getPublishedNews).toHaveBeenCalled();
      expect(mockFacade.getAllNews).not.toHaveBeenCalled();
    });
  });

  // ==================== GET /smartrotom/documents/news/featured ====================

  // ── GET /smartrotom/documents/news/featured ────────────────────────────
  describe('GET /smartrotom/documents/news/featured', () => {
    it('returns 200 and delegates to facade.getFeaturedNews', async () => {
      (mockFacade.getFeaturedNews! as jest.Mock).mockResolvedValue({
        id: 1,
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/news/featured',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getFeaturedNews).toHaveBeenCalled();
    });
  });

  // ==================== GET /smartrotom/documents/news/:newsId ====================

  // ── GET /smartrotom/documents/news/:newsId ─────────────────────────────
  describe('GET /smartrotom/documents/news/:newsId', () => {
    // Delegates to the PUBLISHED-only lookup: ids are sequential, so the
    // unrestricted one made every draft readable by guessing.
    it('returns 200 and delegates to facade.getPublishedNewsById', async () => {
      (mockFacade.getPublishedNewsById! as jest.Mock).mockResolvedValue({
        id: 1,
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/news/1',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getPublishedNewsById).toHaveBeenCalledWith(1);
      expect(mockFacade.getNewsById).not.toHaveBeenCalled();
    });

    it('returns 400 when newsId is non-numeric', async () => {
      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/news/abc',
      );

      expect(res.status).toBe(400);
    });
  });

  // ==================== POST /smartrotom/documents/news (admin) ====================

  // ── POST /smartrotom/documents/news ────────────────────────────────────
  describe('POST /smartrotom/documents/news', () => {
    // SC-47: the five section slugs are the only categories, and the cover
    // fields have hard limits the client mirrors.
    it.each([
      ['category outside the enum', { category: 'Opinion' }],
      ['category free text', { category: 'Eventos' }],
      ['coverFigure of 9 characters', { coverFigure: '123456789' }],
      ['coverLabel of 41 characters', { coverLabel: 'x'.repeat(41) }],
      ['bigWords 0', { bigWords: 0 }],
      ['bigWords 21', { bigWords: 21 }],
      ['imageUrl of 256 characters', { imageUrl: 'x'.repeat(256) }],
      ['exclusive not a boolean', { exclusive: 'yes' }],
      ['aside of 281 characters', { aside: 'x'.repeat(281) }],
      ['eventFacts of 121 characters', { eventFacts: 'x'.repeat(121) }],
      ['eventAt not a date', { eventAt: 'next friday' }],
    ])('returns 400 for %s', async (_label, patch) => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/news')
        .send({ title: 'T', content: 'C', ...patch });

      expect(res.status).toBe(400);
      expect(mockFacade.createNews).not.toHaveBeenCalled();
    });

    it('accepts a slug category and the cover fields at their limits', async () => {
      (mockFacade.createNews! as jest.Mock).mockResolvedValue({ id: 1 } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/news')
        .send({
          title: 'T',
          content: 'C',
          category: 'opinion',
          coverFigure: '12345678',
          coverLabel: 'x'.repeat(40),
          bigWords: 20,
          exclusive: true,
          imageUrl: 'x'.repeat(255),
        });

      expect(res.status).toBe(201);
      expect(mockFacade.createNews).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'opinion',
          coverFigure: '12345678',
          bigWords: 20,
          exclusive: true,
        }),
      );
    });

    it('accepts the aside and event extras, and passes null through', async () => {
      (mockFacade.createNews! as jest.Mock).mockResolvedValue({ id: 1 } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/news')
        .send({
          title: 'T',
          content: 'C',
          aside: 'x'.repeat(280),
          eventAt: '2026-12-20T18:00:00.000Z',
          eventFacts: 'x'.repeat(120),
        });
      expect(res.status).toBe(201);
      expect(mockFacade.createNews).toHaveBeenCalledWith(
        expect.objectContaining({
          aside: 'x'.repeat(280),
          eventAt: '2026-12-20T18:00:00.000Z',
          eventFacts: 'x'.repeat(120),
        }),
      );

      await request(app.getHttpServer())
        .post('/smartrotom/documents/news')
        .send({ title: 'T', content: 'C', aside: null, eventAt: null });
      expect(mockFacade.createNews).toHaveBeenLastCalledWith(
        expect.objectContaining({ aside: null, eventAt: null }),
      );
    });

    it('returns 201 and delegates to facade.createNews', async () => {
      (mockFacade.createNews! as jest.Mock).mockResolvedValue({ id: 1 } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/news')
        .send({ id: 1, title: 'Big News', content: 'Something happened' });

      expect(res.status).toBe(201);
      expect(mockFacade.createNews).toHaveBeenCalled();
    });

    it('returns 400 when title is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/news')
        .send({ id: 1, content: 'Something happened' });

      expect(res.status).toBe(400);
    });
  });

  // ==================== PUT /smartrotom/documents/news/:newsId (admin) ====================

  // ── PUT /smartrotom/documents/news/:newsId ─────────────────────────────
  describe('PUT /smartrotom/documents/news/:newsId', () => {
    it('maps the new fields and lets null clear them', async () => {
      (mockFacade.updateNews! as jest.Mock).mockResolvedValue({ id: 1 } as any);

      const res = await request(app.getHttpServer())
        .put('/smartrotom/documents/news/1')
        .send({
          title: 'T',
          content: 'C',
          coverFigure: null,
          bigWords: null,
          exclusive: false,
        });

      expect(res.status).toBe(200);
      expect(mockFacade.updateNews).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          coverFigure: null,
          bigWords: null,
          exclusive: false,
        }),
      );
    });

    it('returns 400 for a category outside the five sections', async () => {
      const res = await request(app.getHttpServer())
        .put('/smartrotom/documents/news/1')
        .send({ title: 'T', content: 'C', category: 'Opinion' });

      expect(res.status).toBe(400);
    });

    it('returns 200 and delegates to facade.updateNews', async () => {
      (mockFacade.updateNews! as jest.Mock).mockResolvedValue({
        id: 1,
        title: 'Updated',
      } as any);

      const res = await request(app.getHttpServer())
        .put('/smartrotom/documents/news/1')
        .send({ id: 1, title: 'Updated News', content: 'New content' });

      expect(res.status).toBe(200);
      expect(mockFacade.updateNews).toHaveBeenCalledWith(1, expect.any(Object));
    });
  });

  // ==================== DELETE /smartrotom/documents/news/:newsId (admin) ====================

  // ── DELETE /smartrotom/documents/news/:newsId ──────────────────────────
  describe('DELETE /smartrotom/documents/news/:newsId', () => {
    it('returns 200 and delegates to facade.deleteNews', async () => {
      (mockFacade.deleteNews! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer()).delete(
        '/smartrotom/documents/news/1',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.deleteNews).toHaveBeenCalledWith(1);
    });
  });

  // ==================== POST /smartrotom/documents/newsstatus (admin) ====================

  // ── POST /smartrotom/documents/newsstatus ──────────────────────────────
  describe('POST /smartrotom/documents/newsstatus', () => {
    it('returns 201 and delegates to facade.updateNewsStatus', async () => {
      (mockFacade.updateNewsStatus! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/newsstatus')
        // `featured` here is a news ID, not a flag — NewsStatusDto keeps it numeric.
        .send({ published: [1, 2], featured: 1 });

      expect(res.status).toBe(201);
      expect(mockFacade.updateNewsStatus).toHaveBeenCalledWith([1, 2], 1);
    });

    it('returns 400 when featured is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/newsstatus')
        .send({ published: [1] });

      expect(res.status).toBe(400);
    });
  });
});

// SC-46: the facade turns a broken lead rule into a 400, not a 500.
describe('DocumentsFacadeService — NewsRuleError mapping', () => {
  const makeFacade = (newsService: any) =>
    new DocumentsFacadeService(
      mockLogger as any,
      {} as any,
      {} as any,
      {} as any,
      newsService,
    );

  it.each(['createNews', 'updateNews'] as const)(
    '%s maps NewsRuleError to BadRequestException',
    async (method) => {
      const newsService = {
        createNews: jest
          .fn()
          .mockRejectedValue(new NewsRuleError('draft lead')),
        updateNews: jest
          .fn()
          .mockRejectedValue(new NewsRuleError('draft lead')),
      };
      const facade = makeFacade(newsService);

      const call =
        method === 'createNews'
          ? facade.createNews({ title: 'T', content: 'C' })
          : facade.updateNews(1, { featured: true });

      await expect(call).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('keeps wrapping other errors as before', async () => {
    const facade = makeFacade({
      updateNews: jest.fn().mockRejectedValue(new Error('boom')),
    });

    await expect(facade.updateNews(1, {})).rejects.toThrow(
      'Failed to update news: boom',
    );
  });
});

// SC-35 / SC-37: the real RolesGuard in front of the news routes.
class FakeJwtGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const role = req.headers['x-test-role'];
    if (!role) throw new UnauthorizedException();
    req.user = { userId: 9, roles: role === 'none' ? [] : [role] };
    return true;
  }
}

describe('NewsController — guard matrix and GET shape', () => {
  let app: INestApplication;
  const facade = { updateNews: jest.fn(), getPublishedNews: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [NewsController],
      providers: [
        { provide: DocumentsFacadeService, useValue: facade },
        RolesGuard,
        Reflector,
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(FakeJwtGuard)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as any));
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => jest.clearAllMocks());

  it('PUT news/12 anonymous -> 401', async () => {
    const res = await request(app.getHttpServer())
      .put('/smartrotom/documents/news/12')
      .send({ title: 'T', content: 'C', featured: true });

    expect(res.status).toBe(401);
    expect(facade.updateNews).not.toHaveBeenCalled();
  });

  it('PUT news/12 with a role-less JWT -> 403', async () => {
    const res = await request(app.getHttpServer())
      .put('/smartrotom/documents/news/12')
      .set('x-test-role', 'none')
      .send({ title: 'T', content: 'C', featured: true });

    expect(res.status).toBe(403);
    expect(facade.updateNews).not.toHaveBeenCalled();
  });

  it('GET news keeps every pre-existing key and adds the new ones', async () => {
    const article = {
      id: 1,
      title: 'T',
      subtitle: 'S',
      category: 'servidor',
      subcategory: 'Sub',
      published: true,
      featured: false,
      content: 'C',
      buttonText: 'Leer',
      imageUrl: '/img.png',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      author: 'A',
      authorRole: 'R',
      issue: 5,
      claps: 3,
      coverFigure: null,
      coverLabel: null,
      bigWords: null,
      exclusive: false,
    };
    facade.getPublishedNews.mockResolvedValue({
      featured: null,
      news: [article],
    });

    const res = await request(app.getHttpServer()).get(
      '/smartrotom/documents/news',
    );

    expect(res.status).toBe(200);
    const [item] = res.body.data?.news ?? res.body.news;
    for (const key of [
      'id',
      'title',
      'subtitle',
      'category',
      'subcategory',
      'published',
      'featured',
      'content',
      'buttonText',
      'imageUrl',
      'createdAt',
      'updatedAt',
      'author',
      'authorRole',
      'issue',
      'claps',
      'coverFigure',
      'coverLabel',
      'bigWords',
      'exclusive',
    ]) {
      expect(item).toHaveProperty(key);
    }
  });
});
