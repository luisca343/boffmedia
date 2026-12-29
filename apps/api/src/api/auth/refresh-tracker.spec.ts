import { JwtService } from '@nestjs/jwt';
import { env } from '@/config/env';
import { refreshTracker } from './refresh-tracker';

jest.mock('@/config/env', () => ({
  env: {
    JWT_SECRET: 'test-only-credential-for-refresh-limits',
    THROTTLE_TRUSTED_PROXY_IPS: [],
  },
}));
describe('Refresh rate limits', () => {
  const jwt = new JwtService({ secret: env.JWT_SECRET });
  const tracker = (token: string) =>
    refreshTracker({
      body: { refresh_token: token },
      socket: { remoteAddress: '::ffff:192.0.2.3' },
    });
  it('distinguishes accounts behind the same proxy, including after rotation', () => {
    const signed = (sub: number, jti: string) =>
      jwt.sign({ typ: 'refresh', sub, jti });
    expect(tracker(signed(1, 'first'))).toBe(tracker(signed(1, 'second')));
    expect(tracker(signed(2, 'first'))).not.toBe(tracker(signed(1, 'first')));
  });
  it('keeps malformed, expired or non-refresh credentials on the peer limit', () => {
    for (const token of [
      'invalid',
      jwt.sign({ sub: 1 }),
      jwt.sign({ sub: 1, typ: 'refresh' }, { expiresIn: -1 }),
    ]) {
      expect(tracker(token)).toBe('refresh:peer:192.0.2.3');
    }
  });
});
