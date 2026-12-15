import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { PullbewearController } from './pullbewear.controller';
import { PullbewearFacadeService } from './pullbewear.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const KEY = '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365';

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};
const facade = {
  getCatalogue: jest.fn(),
  getWardrobe: jest.fn(),
  quote: jest.fn(),
  checkout: jest.fn(),
  getSaved: jest.fn(),
  save: jest.fn(),
  unsave: jest.fn(),
};

/** Stand-in for the global JwtAuthGuard: honours @Public, else needs a bearer header. */
class FakeJwtGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest();
    if (!req.headers.authorization) throw new UnauthorizedException();
    req.user = { userId: 1, username: 'tester', roles: [], mcUuid: UUID };
    return true;
  }
}

const line = (garmentId: string) => ({ garmentId });

describe('PullbewearController — integration', () => {
  let app: INestApplication;
  const auth = { Authorization: 'Bearer x' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PullbewearController],
      providers: [
        { provide: PullbewearFacadeService, useValue: facade },
        ResponseInterceptor,
        Reflector,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalGuards(new FakeJwtGuard(app.get(Reflector)));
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

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    facade.checkout.mockResolvedValue({ ticketNumber: 1 });
  });

  const checkout = (body: object) =>
    request(app.getHttpServer())
      .post('/smartrotom/pullbewear/checkout')
      .set(auth)
      .send(body);

  it('accepts a valid checkout and passes the caller uuid', async () => {
    const res = await checkout({
      lines: [line('luffy-torso')],
      basketKey: KEY,
      expectedTotal: 5,
    });
    expect(res.status).toBe(201);
    expect(facade.checkout).toHaveBeenCalledWith(
      UUID,
      expect.objectContaining({ basketKey: KEY }),
    );
  });

  it('rejects 25 lines', async () => {
    const lines = Array.from({ length: 25 }, (_, i) => line(`g${i}`));
    expect(
      (await checkout({ lines, basketKey: KEY, expectedTotal: 0 })).status,
    ).toBe(400);
  });

  it('rejects a duplicate garment', async () => {
    const res = await checkout({
      lines: [line('a'), line('a')],
      basketKey: KEY,
      expectedTotal: 0,
    });
    expect(res.status).toBe(400);
  });

  it('rejects a bad basketKey', async () => {
    const res = await checkout({
      lines: [line('a')],
      basketKey: 'nope',
      expectedTotal: 0,
    });
    expect(res.status).toBe(400);
  });

  it('rejects a client-supplied price', async () => {
    const res = await checkout({
      lines: [{ garmentId: 'luffy-torso', price: 1 }],
      basketKey: KEY,
      expectedTotal: 1,
    });
    expect(res.status).toBe(400);
    const top = await checkout({
      lines: [line('luffy-torso')],
      basketKey: KEY,
      expectedTotal: 1,
      price: 1,
    });
    expect(top.status).toBe(400);
    expect(facade.checkout).not.toHaveBeenCalled();
  });

  it('accepts a gift line and trims its note', async () => {
    const res = await checkout({
      lines: [
        {
          garmentId: 'luffy-torso',
          giftTo: '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001',
          note: '  Feliz cumple ',
        },
      ],
      basketKey: KEY,
      expectedTotal: 5,
    });
    expect(res.status).toBe(201);
    expect(facade.checkout.mock.calls[0][1].lines[0].note).toBe('Feliz cumple');
  });

  it('rejects a note over 80 characters and a bad recipient', async () => {
    const to = '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001';
    const long = await checkout({
      lines: [{ garmentId: 'a', giftTo: to, note: 'x'.repeat(81) }],
      basketKey: KEY,
      expectedTotal: 0,
    });
    expect(long.status).toBe(400);
    const bad = await checkout({
      lines: [{ garmentId: 'a', giftTo: 'kaede' }],
      basketKey: KEY,
      expectedTotal: 0,
    });
    expect(bad.status).toBe(400);
    expect(facade.checkout).not.toHaveBeenCalled();
  });

  it('allows the same garment for oneself and as a gift, not twice for the same player', async () => {
    const to = '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001';
    const ok = await checkout({
      lines: [line('a'), { garmentId: 'a', giftTo: to }],
      basketKey: KEY,
      expectedTotal: 0,
    });
    expect(ok.status).toBe(201);
    const dup = await checkout({
      lines: [
        { garmentId: 'a', giftTo: to },
        { garmentId: 'a', giftTo: to },
      ],
      basketKey: KEY,
      expectedTotal: 0,
    });
    expect(dup.status).toBe(400);
  });

  it('answers a facade ConflictError with 409 and its code', async () => {
    facade.checkout.mockRejectedValue(
      new ConflictError(ApiErrorCode.PB_QUOTE_CHANGED, 'changed'),
    );
    const res = await checkout({
      lines: [line('a')],
      basketKey: KEY,
      expectedTotal: 1,
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PB_QUOTE_CHANGED');
  });

  it('serves the catalogue without a token', async () => {
    facade.getCatalogue.mockReturnValue({ collections: [], garments: [] });
    const res = await request(app.getHttpServer()).get(
      '/smartrotom/pullbewear/catalogue',
    );
    expect(res.status).toBe(200);
  });

  it('requires a token for the wardrobe', async () => {
    const res = await request(app.getHttpServer()).get(
      '/smartrotom/pullbewear/wardrobe',
    );
    expect(res.status).toBe(401);
  });

  it('requires a token for quote and checkout', async () => {
    const res = await request(app.getHttpServer())
      .post('/smartrotom/pullbewear/quote')
      .send({ lines: [line('a')] });
    expect(res.status).toBe(401);
  });

  it('saves and unsaves with the caller uuid and answers 204', async () => {
    const put = await request(app.getHttpServer())
      .put('/smartrotom/pullbewear/saved/luffy-torso')
      .set(auth);
    expect(put.status).toBe(204);
    expect(facade.save).toHaveBeenCalledWith(UUID, 'luffy-torso');
    const del = await request(app.getHttpServer())
      .delete('/smartrotom/pullbewear/saved/luffy-torso')
      .set(auth);
    expect(del.status).toBe(204);
    expect(facade.unsave).toHaveBeenCalledWith(UUID, 'luffy-torso');
  });

  it('answers 404 for a garment the catalogue does not know', async () => {
    facade.save.mockRejectedValue(new NotFoundException());
    const res = await request(app.getHttpServer())
      .put('/smartrotom/pullbewear/saved/nope')
      .set(auth);
    expect(res.status).toBe(404);
  });

  it('requires a token for the saved list and its writes', async () => {
    const base = '/smartrotom/pullbewear/saved';
    expect((await request(app.getHttpServer()).get(base)).status).toBe(401);
    expect(
      (await request(app.getHttpServer()).put(`${base}/luffy-torso`)).status,
    ).toBe(401);
    expect(
      (await request(app.getHttpServer()).delete(`${base}/luffy-torso`)).status,
    ).toBe(401);
  });
});
