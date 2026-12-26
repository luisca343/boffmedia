import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { UploadController } from './upload.controller';
import { UploadFacadeService } from './upload.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';

const mockFacade: jest.Mocked<Partial<UploadFacadeService>> = {
  uploadImage: jest.fn(),
  uploadFile: jest.fn(),
  deleteFile: jest.fn(),
  getFileInfo: jest.fn(),
  getSupportedImageTypes: jest.fn(),
  getMaxImageSize: jest.fn(),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

describe('UploadController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [{ provide: UploadFacadeService, useValue: mockFacade }],
    })
      // These specs cover ValidationPipe + routing + facade delegation, not auth.
      // Pass-through the controller guard so the test module needn't wire up
      // passport infrastructure (auth is exercised in live-verify).
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();

    // These routes are not public: the identity that would otherwise come from

    // the URL or the body is taken from the authenticated principal.

    // This suite covers the ValidationPipe and the exception filter, so it

    // runs as a signed-in caller.

    app.use((req: any, _res: any, next: any) => {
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
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => jest.clearAllMocks());

  it('uses metadata supplied after the file part without writing it in Multer', async () => {
    const uploadFile = jest.mocked(mockFacade.uploadFile!);
    uploadFile.mockResolvedValue({
      filename: 'capture.txt',
      path: '/uploads/captures/capture.txt',
      url: '/uploads/captures/capture.txt',
      size: 7,
      mimetype: 'text/plain',
    });
    const buffer = Buffer.from('capture');

    await request(app.getHttpServer())
      .post('/upload/file')
      .attach('file', buffer, 'upload.txt')
      .field('path', 'captures')
      .field('filename', 'capture.txt')
      .expect(201);

    expect(mockFacade.uploadFile).toHaveBeenCalledWith({
      file: expect.objectContaining({ buffer, originalname: 'upload.txt' }),
      path: 'captures',
      filename: 'capture.txt',
      actor: expect.objectContaining({ userId: 1 }),
    });
    expect(uploadFile.mock.calls[0][0].file.path).toBeUndefined();
  });

  it('rejects files over the multipart limit before the service runs', async () => {
    await request(app.getHttpServer())
      .post('/upload/file')
      .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), 'oversize.txt')
      .expect(413);
    expect(mockFacade.uploadFile).not.toHaveBeenCalled();
  });

  // ── DELETE /upload/file ───────────────────────────────────────────────────

  describe('DELETE /upload/file', () => {
    it('returns 200 and calls facade.deleteFile', async () => {
      (mockFacade.deleteFile! as jest.Mock).mockResolvedValue({
        success: true,
        message: 'File deleted',
      });

      const res = await request(app.getHttpServer())
        .delete('/upload/file')
        .send({ filename: 'test.jpg', path: 'avatars' });

      expect(res.status).toBe(200);
      expect(mockFacade.deleteFile).toHaveBeenCalledWith(
        'avatars',
        'test.jpg',
        expect.objectContaining({ userId: 1, username: 'tester' }),
      );
    });

    it('returns 200 when path is omitted (defaults to empty string)', async () => {
      (mockFacade.deleteFile! as jest.Mock).mockResolvedValue({
        success: true,
        message: 'File deleted',
      });

      const res = await request(app.getHttpServer())
        .delete('/upload/file')
        .send({ filename: 'test.jpg' });

      expect(res.status).toBe(200);
      expect(mockFacade.deleteFile).toHaveBeenCalledWith(
        '',
        'test.jpg',
        expect.objectContaining({ userId: 1, username: 'tester' }),
      );
    });
  });

  // ==================== GET /upload/info ====================

  describe('GET /upload/info', () => {
    it('returns 200 and calls facade.getFileInfo', async () => {
      (mockFacade.getFileInfo! as jest.Mock).mockResolvedValue({
        exists: true,
        size: 1024,
        filename: 'test.jpg',
        path: '',
      } as any);

      const res = await request(app.getHttpServer())
        .get('/upload/info')
        .query({ filename: 'test.jpg', path: 'avatars' });

      expect(res.status).toBe(200);
      expect(mockFacade.getFileInfo).toHaveBeenCalledWith(
        'avatars',
        'test.jpg',
        expect.objectContaining({ userId: 1, username: 'tester' }),
      );
    });

    it('returns 400 when filename is missing', async () => {
      const res = await request(app.getHttpServer())
        .get('/upload/info')
        .query({ path: 'avatars' });

      expect(res.status).toBe(400);
      expect(mockFacade.getFileInfo).not.toHaveBeenCalled();
    });

    it('returns 200 when path is omitted', async () => {
      (mockFacade.getFileInfo! as jest.Mock).mockResolvedValue({
        exists: true,
      } as any);

      const res = await request(app.getHttpServer())
        .get('/upload/info')
        .query({ filename: 'test.jpg' });

      expect(res.status).toBe(200);
      expect(mockFacade.getFileInfo).toHaveBeenCalledWith(
        '',
        'test.jpg',
        expect.objectContaining({ userId: 1, username: 'tester' }),
      );
    });
  });

  // ==================== GET /upload/supported-types ====================

  describe('GET /upload/supported-types', () => {
    it('returns 200 and the list of supported types', async () => {
      (mockFacade.getSupportedImageTypes! as jest.Mock).mockReturnValue([
        'jpg',
        'jpeg',
        'png',
        'gif',
        'webp',
      ]);

      const res = await request(app.getHttpServer()).get(
        '/upload/supported-types',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getSupportedImageTypes).toHaveBeenCalled();
      expect(res.body.data.supportedTypes).toEqual([
        'jpg',
        'jpeg',
        'png',
        'gif',
        'webp',
      ]);
    });
  });

  // ==================== GET /upload/limits ====================

  describe('GET /upload/limits', () => {
    it('returns 200 and upload limits', async () => {
      (mockFacade.getMaxImageSize! as jest.Mock).mockReturnValue(
        5 * 1024 * 1024,
      );

      const res = await request(app.getHttpServer()).get('/upload/limits');

      expect(res.status).toBe(200);
      expect(mockFacade.getMaxImageSize).toHaveBeenCalled();
      expect(res.body.data.maxImageSizeBytes).toBe(5 * 1024 * 1024);
      expect(res.body.data.maxImageSizeMB).toBe(5);
    });
  });
});
