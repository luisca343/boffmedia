import {
  INestApplication,
  ValidationPipe,
  CanActivate,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { CapturesController } from './captures.controller';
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
  getCaptures: jest.fn(),
  createCapture: jest.fn(),
  deleteCapture: jest.fn(),
  convertCapture: jest.fn(),
  appendCapture: jest.fn(),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

describe('CapturesController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;
  const base = '/smartrotom/documents/captures';

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CapturesController],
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

  it('GET lists the caller own captures (uuid from the principal)', async () => {
    mockFacade.getCaptures.mockResolvedValue([{ id: 1, text: 'a' }]);
    const res = await request(app.getHttpServer()).get(base);
    expect(res.status).toBe(200);
    expect(mockFacade.getCaptures).toHaveBeenCalledWith(MOCK_UUID);
  });

  it('POST creates (201) with the caller uuid and the place of an in-game capture', async () => {
    mockFacade.createCapture.mockResolvedValue({ id: 2 });
    const res = await request(app.getHttpServer()).post(base).send({
      text: 'hola',
      source: 'juego',
      x: 10,
      y: 64,
      z: -3,
      dimension: 'minecraft:overworld',
    });
    expect(res.status).toBe(201);
    expect(mockFacade.createCapture).toHaveBeenCalledWith(
      MOCK_UUID,
      expect.objectContaining({ text: 'hola', source: 'juego', x: 10, z: -3 }),
    );
  });

  it('POST rejects empty, over-long, bad source, fractional or huge coordinates and unknown fields (400)', async () => {
    const send = (body: object) =>
      request(app.getHttpServer()).post(base).send(body);
    expect((await send({})).status).toBe(400);
    expect((await send({ text: '' })).status).toBe(400);
    expect((await send({ text: 'a'.repeat(2001) })).status).toBe(400);
    expect((await send({ text: 'a'.repeat(2000) })).status).toBe(201);
    expect((await send({ text: 'x', source: 'otro' })).status).toBe(400);
    expect((await send({ text: 'x', x: 1.5 })).status).toBe(400);
    expect((await send({ text: 'x', x: 40_000_000 })).status).toBe(400);
    expect((await send({ text: 'x', dimension: 'a b' })).status).toBe(400);
    expect((await send({ text: 'x', uuid: 'evil' })).status).toBe(400);
  });

  it('DELETE removes; foreign id is 404; non-numeric id is 400', async () => {
    mockFacade.deleteCapture.mockResolvedValue({ success: true });
    const ok = await request(app.getHttpServer()).delete(`${base}/3`);
    expect(ok.status).toBe(200);
    expect(mockFacade.deleteCapture).toHaveBeenCalledWith(3, MOCK_UUID);

    mockFacade.deleteCapture.mockRejectedValue(new NotFoundException('x'));
    expect(
      (await request(app.getHttpServer()).delete(`${base}/9`)).status,
    ).toBe(404);
    expect(
      (await request(app.getHttpServer()).delete(`${base}/abc`)).status,
    ).toBe(400);
  });

  it('POST convert returns the new note id; 404 passes through', async () => {
    mockFacade.convertCapture.mockResolvedValue({ id: 31, success: true });
    const ok = await request(app.getHttpServer()).post(`${base}/3/convert`);
    expect(ok.status).toBe(201);
    expect(mockFacade.convertCapture).toHaveBeenCalledWith(3, MOCK_UUID);

    mockFacade.convertCapture.mockRejectedValue(new NotFoundException('x'));
    expect(
      (await request(app.getHttpServer()).post(`${base}/9/convert`)).status,
    ).toBe(404);
  });

  it('POST append needs a documentId; 403 and 409 pass through', async () => {
    mockFacade.appendCapture.mockResolvedValue({
      documentId: 12,
      success: true,
    });
    const ok = await request(app.getHttpServer())
      .post(`${base}/3/append`)
      .send({ documentId: 12 });
    expect(ok.status).toBe(201);
    expect(mockFacade.appendCapture).toHaveBeenCalledWith(3, MOCK_UUID, 12);

    const send = (body: object) =>
      request(app.getHttpServer()).post(`${base}/3/append`).send(body);
    expect((await send({})).status).toBe(400);
    expect((await send({ documentId: 'abc' })).status).toBe(400);
    expect((await send({ documentId: 0 })).status).toBe(400);
    expect((await send({ documentId: 12, uuid: 'evil' })).status).toBe(400);

    mockFacade.appendCapture.mockRejectedValueOnce(
      new ForbiddenException('viewer'),
    );
    expect((await send({ documentId: 12 })).status).toBe(403);
    mockFacade.appendCapture.mockRejectedValueOnce(
      new ConflictException('stale'),
    );
    expect((await send({ documentId: 12 })).status).toBe(409);
  });
});
