import {
  INestApplication,
  ValidationPipe,
  CanActivate,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { TemplatesController } from './templates.controller';
import { DocumentsFacadeService } from './documents.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';

const MOCK_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

class AllowAllGuard implements CanActivate {
  canActivate() {
    return true;
  }
}

const mockFacade = {
  getTemplates: jest.fn(),
  createTemplateFromNote: jest.fn(),
  renameTemplate: jest.fn(),
  deleteTemplate: jest.fn(),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

describe('TemplatesController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TemplatesController],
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
    app.use((req: any, _res: any, next: any) => {
      req.user = { userId: 1, username: 'tester', mcUuid: MOCK_UUID };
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

  it('GET lists the caller own templates (uuid from the principal)', async () => {
    mockFacade.getTemplates.mockResolvedValue([{ id: 1, name: 'a' }]);
    const res = await request(app.getHttpServer()).get(
      '/smartrotom/documents/templates',
    );
    expect(res.status).toBe(200);
    expect(mockFacade.getTemplates).toHaveBeenCalledWith(MOCK_UUID);
  });

  it('POST creates from a note and returns 201', async () => {
    mockFacade.createTemplateFromNote.mockResolvedValue({ id: 2, name: 'x' });
    const res = await request(app.getHttpServer())
      .post('/smartrotom/documents/templates')
      .send({ name: 'x', noteId: 7 });
    expect(res.status).toBe(201);
    expect(mockFacade.createTemplateFromNote).toHaveBeenCalledWith(
      MOCK_UUID,
      7,
      'x',
    );
  });

  it('POST rejects a missing name, a bad noteId and unknown fields (400)', async () => {
    const send = (body: object) =>
      request(app.getHttpServer())
        .post('/smartrotom/documents/templates')
        .send(body);
    expect((await send({ noteId: 7 })).status).toBe(400);
    expect((await send({ name: 'x', noteId: 'abc' })).status).toBe(400);
    expect((await send({ name: 'x', noteId: 7, uuid: 'evil' })).status).toBe(
      400,
    );
    expect(mockFacade.createTemplateFromNote).not.toHaveBeenCalled();
  });

  it('POST surfaces 403 when the caller does not hold the note', async () => {
    mockFacade.createTemplateFromNote.mockRejectedValue(
      new ForbiddenException('No tienes acceso'),
    );
    const res = await request(app.getHttpServer())
      .post('/smartrotom/documents/templates')
      .send({ name: 'x', noteId: 7 });
    expect(res.status).toBe(403);
  });

  it('PUT renames; 400 on blank name; 404 passes through', async () => {
    mockFacade.renameTemplate.mockResolvedValue({ id: 3, name: 'n' });
    const ok = await request(app.getHttpServer())
      .put('/smartrotom/documents/templates/3')
      .send({ name: 'n' });
    expect(ok.status).toBe(200);
    expect(mockFacade.renameTemplate).toHaveBeenCalledWith(3, MOCK_UUID, 'n');

    const bad = await request(app.getHttpServer())
      .put('/smartrotom/documents/templates/3')
      .send({ name: '' });
    expect(bad.status).toBe(400);

    mockFacade.renameTemplate.mockRejectedValue(new NotFoundException('x'));
    const nf = await request(app.getHttpServer())
      .put('/smartrotom/documents/templates/9')
      .send({ name: 'n' });
    expect(nf.status).toBe(404);
  });

  it('DELETE removes; non-numeric id is 400', async () => {
    mockFacade.deleteTemplate.mockResolvedValue({ success: true });
    const ok = await request(app.getHttpServer()).delete(
      '/smartrotom/documents/templates/3',
    );
    expect(ok.status).toBe(200);
    expect(mockFacade.deleteTemplate).toHaveBeenCalledWith(3, MOCK_UUID);
    const bad = await request(app.getHttpServer()).delete(
      '/smartrotom/documents/templates/abc',
    );
    expect(bad.status).toBe(400);
  });
});
