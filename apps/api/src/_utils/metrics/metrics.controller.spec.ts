import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { Gauge } from 'prom-client';
import request from 'supertest';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { env } from '@/config/env';
import { METRICS_PATH } from './metrics.constants';
import { MetricsController } from './metrics.controller';

describe('MetricsController', () => {
  let app: INestApplication;
  const token = 'metrics-test-token-for-the-local-scraper';
  const originalToken = env.METRICS_SCRAPE_TOKEN;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        PrometheusModule.register({
          path: METRICS_PATH,
          controller: MetricsController,
          defaultMetrics: { enabled: false },
        }),
      ],
      providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
    }).compile();
    const metric = new Gauge({
      name: 'boff_metrics_fixture',
      help: 'Fixture for the protected scrape endpoint',
    });
    metric.set(1);

    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    env.METRICS_SCRAPE_TOKEN = token;
  });

  afterAll(async () => {
    env.METRICS_SCRAPE_TOKEN = originalToken;
    await app?.close();
  });

  it('rejects anonymous requests and unrelated bearer tokens', async () => {
    const server = app.getHttpServer();
    await request(server).get(METRICS_PATH).expect(401);
    await request(server)
      .get(METRICS_PATH)
      .set('Authorization', 'Bearer unrelated-token')
      .expect(401);
  });

  it('denies access while the scraper token is unconfigured', async () => {
    env.METRICS_SCRAPE_TOKEN = undefined;
    await request(app.getHttpServer())
      .get(METRICS_PATH)
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('returns raw Prometheus metrics to the configured scraper', async () => {
    const response = await request(app.getHttpServer())
      .get(METRICS_PATH)
      .set('Authorization', `Bearer ${token}`)
      .expect('Content-Type', /text\/plain/)
      .expect(200);
    expect(response.text).toContain('boff_metrics_fixture 1');
  });
});
