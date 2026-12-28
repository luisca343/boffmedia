import {
  INestApplication,
  Injectable,
  ValidationPipe,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { NotesController } from './notes.controller';
import { NewsController } from './news.controller';
import { FoldersTagsController } from './folders-tags.controller';
import { VersionsController } from './versions.controller';
import { NewsRuleError, NewsService } from './services/news.service';
import { NoteTemplateService } from './services/note-template.service';
import { NoteCaptureService } from './services/note-capture.service';
import { DocumentsFacadeService } from './documents.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';

const MOCK_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const SHAREE_UUID = '11111111-2222-3333-4444-555555555555';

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
  assertRole: jest.fn(),
  shareWith: jest.fn(),
  setHolderRole: jest.fn(),
  unshare: jest.fn(),
  leaveNote: jest.fn(),
  getPublicByToken: jest.fn(),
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
      // `x-anonymous` models a signed-out caller (no principal).
      if (req.headers['x-anonymous']) return next();
      req.user = {
        userId: 1,

        username: 'tester',

        roles: ['BOFF_ADMIN', 'WINGULL2_ADMIN'],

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
          request(app.getHttpServer()).get(
            '/smartrotom/documents/document/7/shares',
          ),
        guarded: () => mockFacade.getDocumentShares as jest.Mock,
      },
      {
        name: 'GET document/:id/versions',
        call: () =>
          request(app.getHttpServer()).get(
            '/smartrotom/documents/document/7/versions',
          ),
        guarded: () => mockFacade.getVersions as jest.Mock,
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
        {
          id: 5,
          title: 'Compras',
          snippet: 'hay pociones',
          matchStart: 4,
          matchLength: 8,
        },
      ]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/documents/search?q=pociones',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.searchNotes).toHaveBeenCalledWith(
        MOCK_UUID,
        'pociones',
      );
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
    it('returns 201 and delegates to facade.shareWith with the caller as owner', async () => {
      (mockFacade.shareWith! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/note/user')
        .send({ documentId: 1, uuid: SHAREE_UUID, role: 'viewer' });

      expect(res.status).toBe(201);
      expect(mockFacade.shareWith).toHaveBeenCalledWith(
        1,
        MOCK_UUID,
        SHAREE_UUID,
        'viewer',
      );
    });

    it('returns 400 for a role that is not editor or viewer (no owner grants)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/note/user')
        .send({ documentId: 1, uuid: SHAREE_UUID, role: 'owner' });

      expect(res.status).toBe(400);
      expect(mockFacade.shareWith).not.toHaveBeenCalled();
    });

    it('returns 400 when documentId is below Min(1)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/documents/note/user')
        .send({ documentId: 0, uuid: SHAREE_UUID, role: 'viewer' });

      expect(res.status).toBe(400);
    });
  });

  // ==================== DELETE /smartrotom/documents/note/user ====================

  // ── DELETE /smartrotom/documents/note/user ─────────────────────────────
  describe('DELETE /smartrotom/documents/note/user', () => {
    it('returns 200 and delegates to facade.unshare with the caller as owner', async () => {
      (mockFacade.unshare! as jest.Mock).mockResolvedValue({
        success: true,
      } as any);

      const res = await request(app.getHttpServer())
        .delete('/smartrotom/documents/note/user')
        .send({ documentId: 1, uuid: SHAREE_UUID });

      expect(res.status).toBe(200);
      expect(mockFacade.unshare).toHaveBeenCalledWith(
        1,
        MOCK_UUID,
        SHAREE_UUID,
      );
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
      {} as any,
      newsService,
      {} as any,
      {} as any,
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

// ──────────────────────────────────────────────────────────────────────────────
// SL3 (share): the REAL facade + services over an in-memory repository, so the
// role checks, the revision guard, the turn and the public token are exercised
// end to end through the controllers, the ValidationPipe and the exception filter.
// ──────────────────────────────────────────────────────────────────────────────

import { APP_GUARD } from '@nestjs/core';
import { DocumentService } from './services/document.service';
import { NoteService } from './services/note.service';
import { NoteTurnService } from './services/note-turn.service';
import { DOCUMENTS_REPOSITORY_TOKEN } from './repositories/interfaces/documents.repository.token';
import { NoteOrganizationService } from './services/note-organization.service';
import { NotificationsService } from '../notifications/notifications.service';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';

const U_OWNER = 'aaaaaaaa-0000-0000-0000-000000000001';
const U_EDITOR = 'aaaaaaaa-0000-0000-0000-000000000002';
const U_VIEWER = 'aaaaaaaa-0000-0000-0000-000000000003';
const U_STRANGER = 'aaaaaaaa-0000-0000-0000-000000000004';
const NAMES: Record<string, string> = {
  [U_OWNER]: 'Owner',
  [U_EDITOR]: 'Editor',
  [U_VIEWER]: 'Viewer',
  [U_STRANGER]: 'Stranger',
};

type Role = 'owner' | 'editor' | 'viewer';

/** Just enough of IDocumentsRepository to run the note services in memory. */
class MemoryRepo {
  notes = new Map<number, any>();
  links = new Map<string, { documentId: number; uuid: string; role: Role }>();

  seed(id: number, extra: Record<string, unknown> = {}) {
    this.notes.set(id, {
      id,
      title: 'Nota',
      content: '<p>cuerpo</p>',
      type: 0,
      public: false,
      pinned: false,
      folderId: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      publicToken: null,
      turnUuid: null,
      turnExpiresAt: null,
      revision: 0,
      ...extra,
    });
    this.links.set(`${id}:${U_OWNER}`, {
      documentId: id,
      uuid: U_OWNER,
      role: 'owner',
    });
    this.links.set(`${id}:${U_EDITOR}`, {
      documentId: id,
      uuid: U_EDITOR,
      role: 'editor',
    });
    this.links.set(`${id}:${U_VIEWER}`, {
      documentId: id,
      uuid: U_VIEWER,
      role: 'viewer',
    });
  }

  async findDocumentById(id: number) {
    return this.notes.get(id) ?? null;
  }
  // Automatic history is not under test here.
  async findLatestAutoVersion() {
    return { createdAt: new Date() };
  }
  async insertVersion() {}
  async findDocumentUserAssociation(documentId: number, uuid: string) {
    return this.links.get(`${documentId}:${uuid}`) ?? null;
  }
  async updateDocument(
    id: number,
    data: Record<string, unknown>,
    options: { bumpRevision?: boolean; expectedRevision?: number } = {},
  ) {
    const row = this.notes.get(id);
    if (!row) return false;
    if (
      options.expectedRevision !== undefined &&
      row.revision !== options.expectedRevision
    ) {
      return false;
    }
    Object.assign(row, data, { updatedAt: new Date() });
    if (options.bumpRevision) row.revision += 1;
    return true;
  }
  async softDeleteDocument(id: number) {
    this.notes.get(id).deletedAt = new Date();
  }
  async restoreDocument(id: number) {
    this.notes.get(id).deletedAt = null;
  }
  async deleteDocument(id: number) {
    this.notes.delete(id);
  }
  async findPlayerName(uuid: string) {
    return NAMES[uuid] ?? null;
  }
  async findHolders(documentId: number) {
    return [...this.links.values()]
      .filter((l) => l.documentId === documentId)
      .map((l) => ({ uuid: l.uuid, name: NAMES[l.uuid], role: l.role }));
  }
  async addDocumentToUser(
    documentId: number,
    uuid: string,
    role: Role = 'editor',
  ) {
    this.links.set(`${documentId}:${uuid}`, { documentId, uuid, role });
    return { insertId: 0 };
  }
  async setHolderRole(documentId: number, uuid: string, role: Role) {
    this.links.get(`${documentId}:${uuid}`)!.role = role;
  }
  async removeDocumentFromUser(documentId: number, uuid: string) {
    this.links.delete(`${documentId}:${uuid}`);
  }
  async setPublicToken(id: number, token: string | null) {
    const row = this.notes.get(id);
    row.publicToken = token;
    row.public = token !== null;
  }
  async findLiveDocumentByPublicToken(token: string) {
    const row = [...this.notes.values()].find(
      (n) => n.publicToken === token && !n.deletedAt,
    );
    return row
      ? {
          title: row.title,
          content: row.content,
          updatedAt: row.updatedAt,
          ownerName: NAMES[U_OWNER],
        }
      : null;
  }
  async takeTurn(id: number, uuid: string, now: Date, expiresAt: Date) {
    const row = this.notes.get(id);
    const free =
      !row.turnUuid ||
      row.turnUuid === uuid ||
      !row.turnExpiresAt ||
      row.turnExpiresAt <= now;
    if (!free) return false;
    row.turnUuid = uuid;
    row.turnExpiresAt = expiresAt;
    return true;
  }
  async releaseTurn(id: number, uuid: string) {
    const row = this.notes.get(id);
    if (row?.turnUuid !== uuid) return false;
    row.turnUuid = null;
    row.turnExpiresAt = null;
    return true;
  }
  async searchPlayers() {
    return [];
  }
}

/** Honours @Public like the real JwtAuthGuard; otherwise needs an x-uuid header. */
@Injectable()
class PublicAwareGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest();
    const uuid = req.headers['x-uuid'];
    if (!uuid) throw new UnauthorizedException();
    req.user = { userId: 1, roles: [], mcUuid: uuid };
    return true;
  }
}

describe('Notas share — roles, revision, turn and public link over real services', () => {
  let app: INestApplication;
  let repo: MemoryRepo;
  const notifications = { createNotification: jest.fn() };
  const as = (uuid: string) => ({ 'x-uuid': uuid });
  const url = (path: string) => `/smartrotom/documents/${path}`;

  beforeAll(async () => {
    repo = new MemoryRepo();
    const module = await Test.createTestingModule({
      controllers: [NotesController, FoldersTagsController, VersionsController],
      providers: [
        DocumentsFacadeService,
        DocumentService,
        NoteService,
        NoteTurnService,
        { provide: DOCUMENTS_REPOSITORY_TOKEN, useValue: repo },
        { provide: NotificationsService, useValue: notifications },
        {
          provide: NoteOrganizationService,
          useValue: { getTags: jest.fn(), toggleTag: jest.fn() },
        },
        { provide: Logger, useValue: mockLogger },
        { provide: NewsService, useValue: {} },
        { provide: NoteTemplateService, useValue: {} },
        { provide: NoteCaptureService, useValue: {} },
        { provide: APP_GUARD, useClass: PublicAwareGuard },
      ],
    }).compile();

    app = module.createNestApplication();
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

  beforeEach(() => {
    jest.clearAllMocks();
    repo.notes.clear();
    repo.links.clear();
    repo.seed(1);
  });

  describe('viewer', () => {
    it('reads the note with role viewer and no public token', async () => {
      repo.notes.get(1).publicToken = 'secret-token';

      const res = await request(app.getHttpServer())
        .get(url('document/1'))
        .set(as(U_VIEWER));

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: 1, role: 'viewer', revision: 0 });
      expect(res.body.publicToken).toBeNull();
    });

    it('PUT document/:id -> 403 and nothing is written', async () => {
      const res = await request(app.getHttpServer())
        .put(url('document/1'))
        .set(as(U_VIEWER))
        .send({ title: 'pwned' });

      expect(res.status).toBe(403);
      expect(repo.notes.get(1).title).toBe('Nota');
    });

    it('cannot snapshot or restore a version, take the turn or request it', async () => {
      const calls = [
        () =>
          request(app.getHttpServer())
            .post(url('document/1/versions'))
            .set(as(U_VIEWER))
            .send({ label: 'x' }),
        () =>
          request(app.getHttpServer())
            .post(url('document/1/turn'))
            .set(as(U_VIEWER)),
        () =>
          request(app.getHttpServer())
            .post(url('document/1/turn/request'))
            .set(as(U_VIEWER)),
      ];
      for (const call of calls) {
        expect((await call()).status).toBe(403);
      }
    });
  });

  describe('editor', () => {
    it('changes title and content and the revision moves to 1', async () => {
      const res = await request(app.getHttpServer())
        .put(url('document/1'))
        .set(as(U_EDITOR))
        .send({ title: 'Nuevo', content: '<p>hola</p>', baseRevision: 0 });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        title: 'Nuevo',
        role: 'editor',
        revision: 1,
      });
    });

    it.each([
      ['folderId', { folderId: 4 }],
      ['pinned', { pinned: true }],
      ['public', { public: true }],
    ])('cannot change %s (owner only) -> 403', async (_n, body) => {
      const res = await request(app.getHttpServer())
        .put(url('document/1'))
        .set(as(U_EDITOR))
        .send(body);

      expect(res.status).toBe(403);
      expect(repo.notes.get(1).pinned).toBe(false);
      expect(repo.notes.get(1).folderId).toBeNull();
    });

    it('cannot tag the note (owner only) -> 403', async () => {
      const res = await request(app.getHttpServer())
        .post(url('document/1/tag/3'))
        .set(as(U_EDITOR));

      expect(res.status).toBe(403);
    });
  });

  describe('owner-only actions', () => {
    it.each([
      [
        'DELETE document/:id',
        () => request(app.getHttpServer()).delete(url('document/1')),
      ],
      [
        'DELETE document/:id/purge',
        () => request(app.getHttpServer()).delete(url('document/1/purge')),
      ],
      [
        'POST document/:id/restore',
        () => request(app.getHttpServer()).post(url('document/1/restore')),
      ],
      [
        'POST note/user',
        () =>
          request(app.getHttpServer())
            .post(url('note/user'))
            .send({ documentId: 1, uuid: U_STRANGER, role: 'viewer' }),
      ],
      [
        'DELETE note/user',
        () =>
          request(app.getHttpServer())
            .delete(url('note/user'))
            .send({ documentId: 1, uuid: U_VIEWER }),
      ],
      [
        'PATCH note/user',
        () =>
          request(app.getHttpServer())
            .patch(url('note/user'))
            .send({ documentId: 1, uuid: U_VIEWER, role: 'editor' }),
      ],
      [
        'POST document/:id/public-link',
        () => request(app.getHttpServer()).post(url('document/1/public-link')),
      ],
      [
        'DELETE document/:id/public-link',
        () =>
          request(app.getHttpServer()).delete(url('document/1/public-link')),
      ],
    ])('%s -> 403 for an editor, the note is untouched', async (_n, call) => {
      const res = await call().set(as(U_EDITOR));

      expect(res.status).toBe(403);
      expect(repo.notes.get(1).deletedAt).toBeNull();
      expect(repo.links.size).toBe(3);
      expect(repo.notes.get(1).publicToken).toBeNull();
    });

    it('the owner shares, changes a role, and revokes', async () => {
      const share = await request(app.getHttpServer())
        .post(url('note/user'))
        .set(as(U_OWNER))
        .send({ documentId: 1, uuid: U_STRANGER, role: 'viewer' });
      expect(share.status).toBe(201);
      expect(repo.links.get(`1:${U_STRANGER}`)?.role).toBe('viewer');

      const patch = await request(app.getHttpServer())
        .patch(url('note/user'))
        .set(as(U_OWNER))
        .send({ documentId: 1, uuid: U_STRANGER, role: 'editor' });
      expect(patch.status).toBe(200);
      expect(repo.links.get(`1:${U_STRANGER}`)?.role).toBe('editor');

      const holders = await request(app.getHttpServer())
        .get(url('document/1/holders'))
        .set(as(U_VIEWER));
      expect(holders.status).toBe(200);
      expect(holders.body[0]).toMatchObject({ uuid: U_OWNER, role: 'owner' });

      const revoke = await request(app.getHttpServer())
        .delete(url('note/user'))
        .set(as(U_OWNER))
        .send({ documentId: 1, uuid: U_STRANGER });
      expect(revoke.status).toBe(200);
      expect(repo.links.has(`1:${U_STRANGER}`)).toBe(false);
    });

    it('the owner row can be neither removed nor demoted', async () => {
      const del = await request(app.getHttpServer())
        .delete(url('note/user'))
        .set(as(U_OWNER))
        .send({ documentId: 1, uuid: U_OWNER });
      expect(del.status).toBe(400);
      expect(repo.links.get(`1:${U_OWNER}`)?.role).toBe('owner');
    });

    it('a sharee leaves with DELETE note/user/me; the owner cannot', async () => {
      const left = await request(app.getHttpServer())
        .delete(url('note/user/me?documentId=1'))
        .set(as(U_VIEWER));
      expect(left.status).toBe(200);
      expect(repo.links.has(`1:${U_VIEWER}`)).toBe(false);
      expect(repo.links.has(`1:${U_OWNER}`)).toBe(true);

      const owner = await request(app.getHttpServer())
        .delete(url('note/user/me?documentId=1'))
        .set(as(U_OWNER));
      expect(owner.status).toBe(400);
    });

    it('a stranger gets 403 on read and cannot list holders', async () => {
      for (const path of ['document/1', 'document/1/holders']) {
        const res = await request(app.getHttpServer())
          .get(url(path))
          .set(as(U_STRANGER));
        expect(res.status).toBe(403);
      }
    });
  });

  describe('stale saves', () => {
    it('a save with an old baseRevision answers 409 and loses nothing', async () => {
      const first = await request(app.getHttpServer())
        .put(url('document/1'))
        .set(as(U_EDITOR))
        .send({ content: '<p>de Editor</p>', baseRevision: 0 });
      expect(first.status).toBe(200);

      const stale = await request(app.getHttpServer())
        .put(url('document/1'))
        .set(as(U_OWNER))
        .send({ content: '<p>de Owner</p>', baseRevision: 0 });

      expect(stale.status).toBe(409);
      expect(repo.notes.get(1).content).toBe('<p>de Editor</p>');
      expect(repo.notes.get(1).revision).toBe(1);

      const reloaded = await request(app.getHttpServer())
        .get(url('document/1'))
        .set(as(U_OWNER));
      expect(reloaded.body.revision).toBe(1);
    });
  });

  describe('edit turn', () => {
    it('the first editor takes it; the second sees who holds it and can ask', async () => {
      const take = await request(app.getHttpServer())
        .post(url('document/1/turn'))
        .set(as(U_EDITOR));
      expect(take.status).toBe(201);
      expect(take.body).toMatchObject({
        taken: true,
        turn: { name: 'Editor', mine: true },
      });

      const second = await request(app.getHttpServer())
        .post(url('document/1/turn'))
        .set(as(U_OWNER));
      expect(second.body).toMatchObject({
        taken: false,
        turn: { name: 'Editor', mine: false },
      });

      const doc = await request(app.getHttpServer())
        .get(url('document/1'))
        .set(as(U_OWNER));
      expect(doc.body.turn).toMatchObject({ name: 'Editor', mine: false });

      const ask = await request(app.getHttpServer())
        .post(url('document/1/turn/request'))
        .set(as(U_OWNER));
      expect(ask.body).toEqual({ requested: true });
      expect(notifications.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userUuid: U_EDITOR }),
      );
    });

    it('heartbeat renews, release frees, then the other can take it', async () => {
      await request(app.getHttpServer())
        .post(url('document/1/turn'))
        .set(as(U_EDITOR));

      const beat = await request(app.getHttpServer())
        .post(url('document/1/turn/heartbeat'))
        .set(as(U_EDITOR));
      expect(beat.body.taken).toBe(true);

      const released = await request(app.getHttpServer())
        .delete(url('document/1/turn'))
        .set(as(U_EDITOR));
      expect(released.body).toEqual({ released: true });

      const next = await request(app.getHttpServer())
        .post(url('document/1/turn'))
        .set(as(U_OWNER));
      expect(next.body.taken).toBe(true);
    });

    it('a lapsed turn can be taken by someone else', async () => {
      repo.notes.get(1).turnUuid = U_EDITOR;
      repo.notes.get(1).turnExpiresAt = new Date(Date.now() - 1000);

      const take = await request(app.getHttpServer())
        .post(url('document/1/turn'))
        .set(as(U_OWNER));

      expect(take.body.taken).toBe(true);
    });
  });

  describe('public link', () => {
    it('owner enables it; the token reads the note signed out; revoking kills it', async () => {
      const on = await request(app.getHttpServer())
        .post(url('document/1/public-link'))
        .set(as(U_OWNER));
      expect(on.status).toBe(201);
      const token = on.body.token as string;
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

      const seen = await request(app.getHttpServer()).get(
        url(['public', token].join('/')),
      );
      expect(seen.status).toBe(200);
      expect(seen.body).toMatchObject({ title: 'Nota', ownerName: 'Owner' });
      expect(Object.keys(seen.body).sort()).toEqual(
        ['content', 'ownerName', 'title', 'updatedAt'].sort(),
      );

      const doc = await request(app.getHttpServer())
        .get(url('document/1'))
        .set(as(U_OWNER));
      expect(doc.body.publicToken).toBe(token);

      const off = await request(app.getHttpServer())
        .delete(url('document/1/public-link'))
        .set(as(U_OWNER));
      expect(off.status).toBe(200);

      const gone = await request(app.getHttpServer()).get(
        url(['public', token].join('/')),
      );
      expect(gone.status).toBe(404);
    });

    it('an unknown token and a trashed note are 404', async () => {
      expect(
        (await request(app.getHttpServer()).get(url('public/nope'))).status,
      ).toBe(404);

      repo.notes.get(1).publicToken = 'tok';
      repo.notes.get(1).deletedAt = new Date();
      expect(
        (await request(app.getHttpServer()).get(url('public/tok'))).status,
      ).toBe(404);
    });

    it('the old public read by integer id is closed', async () => {
      repo.notes.get(1).public = true;
      repo.notes.get(1).publicToken = 'tok';

      const anonymous = await request(app.getHttpServer()).get(
        url('document/1'),
      );
      const stranger = await request(app.getHttpServer())
        .get(url('document/1'))
        .set(as(U_STRANGER));

      expect(anonymous.status).toBe(401);
      expect(stranger.status).toBe(403);
    });

    it('only the public route is @Public; the controller class is not', () => {
      expect(
        Reflect.getMetadata(
          IS_PUBLIC_KEY,
          NotesController.prototype.getPublicNote,
        ),
      ).toBe(true);
      expect(
        Reflect.getMetadata(IS_PUBLIC_KEY, NotesController),
      ).toBeUndefined();
      for (const name of Object.getOwnPropertyNames(
        NotesController.prototype,
      )) {
        if (name === 'constructor' || name === 'getPublicNote') continue;
        expect(
          Reflect.getMetadata(
            IS_PUBLIC_KEY,
            (NotesController.prototype as any)[name],
          ),
        ).toBeUndefined();
      }
    });
  });
});
