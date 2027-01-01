import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { SocketsGateway } from '@api/_utils/sockets/sockets.gateway';
import { StarbankFacadeService } from '../starbank/starbank.facade.service';
jest.mock('../starbank/starbank.facade.service', () => ({
  StarbankFacadeService: class {},
}));
import { RewardsController } from './rewards.controller';
import { identify } from './provision';
import { initial } from './ledger';
import { env } from '@/config/env';
const request = require('supertest') as typeof import('supertest');
jest.mock('@/config/env', () => ({
  env: {
    MC_WORLD: 'sample-world',
    TERAS_API_TOKEN: 'sample-token-only-for-this-test',
    WINGULL_REWARDS: 'off',
  },
}));
jest.mock('@api/_utils/sockets/sockets.gateway', () => ({
  SocketsGateway: class {},
}));
describe('Reward endpoints', () => {
  let app: INestApplication;
  const db = { transaction: jest.fn(), execute: jest.fn() };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RewardsController],
      providers: [
        { provide: StarbankFacadeService, useValue: {} },
        { provide: DRIZZLE, useValue: db },
        { provide: SocketsGateway, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  const root = '/smartrotom/recompensas';
  it('never accepts a player credential for delivery or lookup', async () => {
    const http = request(app.getHttpServer());
    await http
      .post(root + '/entregas')
      .set('Authorization', 'Bearer player')
      .send({})
      .expect(401);
    await http.get(root + '/entregas/key').expect(401);
    await http.get(root + '/pc/sample-world/user').expect(401);
    expect(db.transaction).not.toHaveBeenCalled();
  });
  it('keeps new deliveries paused until activation and isolates the PC check', async () => {
    const http = request(app.getHttpServer());
    const auth = 'Bearer ' + env.TERAS_API_TOKEN;
    await http
      .post(root + '/entregas')
      .set('Authorization', auth)
      .send({})
      .expect(503);
    await http
      .get(root + '/pc/other/user')
      .set('Authorization', auth)
      .expect(403);
    const result = await http
      .get(root + '/pc/sample-world/user')
      .set('Authorization', auth)
      .expect(200);
    expect(result.body).toEqual({
      uuid: 'user',
      server: 'sample-world',
      allowed: true,
    });
    expect(db.execute).not.toHaveBeenCalled();
  });
});
it('refuses partial or ambiguous catalogue provisioning', () => {
  const apps = [...initial, 'PC'].map((name, id) => ({
    id,
    name,
    url: null,
    active: 1,
    clave: null,
  }));
  expect(identify(apps).get(6)).toBe('pc');
  expect(() => identify(apps.slice(1))).toThrow();
  expect(() => identify([...apps, { ...apps[0], id: 99 }])).toThrow();
});
