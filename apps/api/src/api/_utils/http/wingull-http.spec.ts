import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { createWingullHttp } from './wingull-http';

/** Captures the request the client would send, without any network. */
function capture() {
  const seen: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    seen.push(config);
    return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
  };
  return { seen, adapter };
}

describe('createWingullHttp', () => {
  it('sends the bearer token on reads and writes when a token is set', async () => {
    const { seen, adapter } = capture();
    const client = createWingullHttp('s3cret');

    await client.get('http://game.test/quests/all', { adapter });
    await client.post(
      'http://game.test/givepokemon',
      { uuid: 'u' },
      { adapter },
    );

    expect(seen).toHaveLength(2);
    for (const config of seen) {
      expect(config.headers.get('Authorization')).toBe('Bearer s3cret');
    }
  });

  it('trims the configured token', async () => {
    const { seen, adapter } = capture();
    await createWingullHttp('  s3cret \n').get('http://game.test/health', {
      adapter,
    });

    expect(seen[0].headers.get('Authorization')).toBe('Bearer s3cret');
  });

  it.each([undefined, '', '   '])(
    'sends no Authorization header when the token is %p',
    async (token) => {
      const { seen, adapter } = capture();
      await createWingullHttp(token).post(
        'http://game.test/message',
        {},
        { adapter },
      );

      expect(seen[0].headers.get('Authorization')).toBeUndefined();
    },
  );

  it('keeps per-call headers and options', async () => {
    const { seen, adapter } = capture();
    await createWingullHttp('s3cret').get('http://game.test/regions', {
      adapter,
      timeout: 1234,
      headers: { 'X-Trace': 'abc' },
    });

    expect(seen[0].timeout).toBe(1234);
    expect(seen[0].headers.get('X-Trace')).toBe('abc');
    expect(seen[0].headers.get('Authorization')).toBe('Bearer s3cret');
  });
});
