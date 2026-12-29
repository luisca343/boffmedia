import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Reflector } from '@nestjs/core';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { env } from '@/config/env';
import {
  ALWAYS_THROTTLE,
  GlobalThrottlerGuard,
} from './global-throttler.guard';

class TestGuard extends GlobalThrottlerGuard {
  tracker(req: Parameters<GlobalThrottlerGuard['getTracker']>[0]) {
    return this.getTracker(req);
  }

  skip(
    req: Parameters<GlobalThrottlerGuard['getTracker']>[0],
    type = 'http',
    handler = () => undefined,
  ) {
    const context = new ExecutionContextHost([req], null, handler);
    context.setType(type);
    return this.shouldSkip(context);
  }
}

describe('GlobalThrottlerGuard ingress identity', () => {
  const guard = new TestGuard([], {} as ThrottlerStorage, new Reflector());
  const original = env.THROTTLE_TRUSTED_PROXY_IPS;

  beforeEach(() => {
    env.THROTTLE_TRUSTED_PROXY_IPS = ['192.0.2.1', '2001:db8::1'];
  });

  afterAll(() => {
    env.THROTTLE_TRUSTED_PROXY_IPS = original;
  });

  it('keeps account identity and the authenticated Minecraft exemption', async () => {
    const request = {
      user: { userId: 5 },
      socket: { remoteAddress: '192.0.2.1' },
    };
    await expect(guard.skip(request)).resolves.toBe(false);
    await expect(guard.tracker(request)).resolves.toBe('user:5');
    await expect(guard.skip({ ...request, serverAuthed: true })).resolves.toBe(
      true,
    );
    await expect(guard.skip(request, 'ws')).resolves.toBe(true);
  });

  it('enables anonymous limits only when the topology is configured', async () => {
    await expect(guard.skip({})).resolves.toBe(false);
    env.THROTTLE_TRUSTED_PROXY_IPS = [];
    await expect(guard.skip({})).resolves.toBe(true);
    const handler = () => undefined;
    Reflect.defineMetadata(ALWAYS_THROTTLE, true, handler);
    await expect(guard.skip({}, 'http', handler)).resolves.toBe(false);
  });

  it('uses the socket address on a direct connection', async () => {
    await expect(
      guard.tracker({
        socket: { remoteAddress: '::ffff:198.51.100.10' },
        headers: { 'x-forwarded-for': '203.0.113.1' },
      }),
    ).resolves.toBe('anonymous:198.51.100.10');
  });

  it('uses the nearest untrusted IP when ingress supplies a proxy chain', async () => {
    await expect(
      guard.tracker({
        socket: { remoteAddress: '::ffff:192.0.2.1' },
        headers: {
          'x-forwarded-for': '203.0.113.1, 198.51.100.10, 2001:0db8:0000::0001',
        },
      }),
    ).resolves.toBe('anonymous:198.51.100.10');
  });

  it('groups invalid or incomplete proxy information under the peer address', async () => {
    const socket = { remoteAddress: '192.0.2.1' };
    await expect(guard.tracker({ socket })).resolves.toBe(
      'anonymous:192.0.2.1',
    );
    await expect(
      guard.tracker({ socket, headers: { 'x-forwarded-for': 'example.test' } }),
    ).resolves.toBe('anonymous:192.0.2.1');
  });
});
