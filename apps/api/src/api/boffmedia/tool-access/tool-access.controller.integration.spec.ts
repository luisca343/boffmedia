import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { ToolAccessController } from './tool-access.controller';
import { ToolAccessService } from './tool-access.service';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { NotFoundError } from '@/common/errors/domain-error';
import type { ApiErrorCode } from '@/common/errors/error-codes.generated';

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockService = { list: jest.fn(), update: jest.fn() };

// Stands in for passport: the real RolesGuard is what is under test, so the
// fake only decides "is there a principal", driven by a header.
class FakeJwtGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const role = req.headers['x-test-role'];
    if (!role) throw new UnauthorizedException();
    req.user = { userId: 9, roles: role === 'none' ? [] : [role] };
    return true;
  }
}

const entry = {
  toolId: 'pokemon.tcgpocket',
  parentId: null,
  state: 'staff',
  defaultState: 'enabled',
  overridden: true,
  effectiveState: 'staff',
};

describe('ToolAccessController — integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ToolAccessController],
      providers: [
        { provide: ToolAccessService, useValue: mockService },
        RolesGuard,
        Reflector,
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(FakeJwtGuard)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as any));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('GET is anonymous, cacheable and exposes no updatedBy', async () => {
    mockService.list.mockResolvedValue([entry]);
    const res = await request(app.getHttpServer()).get('/tools/access');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('max-age=60');
    expect(JSON.stringify(res.body)).not.toContain('updatedBy');
  });

  it('PATCH anonymous -> 401', async () => {
    const res = await request(app.getHttpServer())
      .patch('/tools/access/pokemon.tcgpocket')
      .send({ state: 'staff' });
    expect(res.status).toBe(401);
    expect(mockService.update).not.toHaveBeenCalled();
  });

  it('PATCH non-admin -> 403', async () => {
    const res = await request(app.getHttpServer())
      .patch('/tools/access/pokemon.tcgpocket')
      .set('x-test-role', 'none')
      .send({ state: 'staff' });
    expect(res.status).toBe(403);
    expect(mockService.update).not.toHaveBeenCalled();
  });

  it('PATCH invalid state -> 400', async () => {
    const res = await request(app.getHttpServer())
      .patch('/tools/access/pokemon.tcgpocket')
      .set('x-test-role', 'BOFF_ADMIN')
      .send({ state: 'maybe' });
    expect(res.status).toBe(400);
    expect(mockService.update).not.toHaveBeenCalled();
  });

  it('PATCH unknown id -> 404', async () => {
    mockService.update.mockRejectedValue(
      new NotFoundError(
        'TOOL_ACCESS_UNKNOWN_TOOL' as unknown as ApiErrorCode,
        'Unknown tool',
      ),
    );
    const res = await request(app.getHttpServer())
      .patch('/tools/access/nope')
      .set('x-test-role', 'BOFF_ADMIN')
      .send({ state: 'staff' });
    expect(res.status).toBe(404);
  });

  it('PATCH admin -> 200 and delegates with the principal id', async () => {
    mockService.update.mockResolvedValue(entry);
    const res = await request(app.getHttpServer())
      .patch('/tools/access/pokemon.tcgpocket')
      .set('x-test-role', 'BOFF_ADMIN')
      .send({ state: 'staff' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ toolId: 'pokemon.tcgpocket' });
    expect(mockService.update).toHaveBeenCalledWith(
      'pokemon.tcgpocket',
      'staff',
      9,
    );
  });
});
