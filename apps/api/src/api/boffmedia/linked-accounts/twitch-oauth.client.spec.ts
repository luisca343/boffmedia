import { Logger } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { TwitchOAuthClient, TwitchOAuthError } from './twitch-oauth.client';

jest.mock('@/config/env', () => ({
  env: { TWITCH_CLIENT_ID: 'cid', TWITCH_CLIENT_SECRET: 'csecret' },
}));

const SECRET_ACCESS = 'access-token-value-1';
const SECRET_REFRESH = 'refresh-token-value-1';

describe('TwitchOAuthClient', () => {
  let http: { get: jest.Mock; post: jest.Mock };
  let client: TwitchOAuthClient;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    http = { get: jest.fn(), post: jest.fn() };
    client = new TwitchOAuthClient(http as never);
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('exchangeCode posts a form with the code, redirect and an 8 s timeout', async () => {
    http.post.mockReturnValue(
      of({
        status: 200,
        data: {
          access_token: SECRET_ACCESS,
          refresh_token: SECRET_REFRESH,
          expires_in: 3600,
          scope: ['user:read:email'],
        },
      }),
    );
    const tokens = await client.exchangeCode('thecode', 'https://x/cb');
    const [url, body, cfg] = http.post.mock.calls[0];
    expect(url).toBe('https://id.twitch.tv/oauth2/token');
    const form = new URLSearchParams(body);
    expect(form.get('grant_type')).toBe('authorization_code');
    expect(form.get('code')).toBe('thecode');
    expect(form.get('redirect_uri')).toBe('https://x/cb');
    expect(form.get('client_secret')).toBe('csecret');
    expect(cfg.timeout).toBe(8000);
    expect(tokens).toEqual({
      accessToken: SECRET_ACCESS,
      refreshToken: SECRET_REFRESH,
      expiresIn: 3600,
      scopes: ['user:read:email'],
    });
  });

  it('validate sends the OAuth header and maps the identity', async () => {
    http.get.mockReturnValue(
      of({
        status: 200,
        data: { user_id: '42', login: 'ash', scopes: ['s'], expires_in: 99 },
      }),
    );
    const out = await client.validate(SECRET_ACCESS);
    const [url, cfg] = http.get.mock.calls[0];
    expect(url).toBe('https://id.twitch.tv/oauth2/validate');
    expect(cfg.headers.Authorization).toBe(`OAuth ${SECRET_ACCESS}`);
    expect(out).toEqual({
      userId: '42',
      login: 'ash',
      scopes: ['s'],
      expiresIn: 99,
    });
  });

  it('failures log the endpoint and status only, never a token or header', async () => {
    http.post.mockReturnValue(
      throwError(() => ({
        response: { status: 400, data: { message: SECRET_REFRESH } },
        config: { data: `refresh_token=${SECRET_REFRESH}` },
        message: `failed ${SECRET_REFRESH}`,
      })),
    );
    await expect(
      client.exchangeCode('c', 'https://x/cb'),
    ).rejects.toBeInstanceOf(
      TwitchOAuthError,
    );
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('token');
    expect(logged).toContain('400');
    expect(logged).not.toContain(SECRET_REFRESH);
    expect(logged).not.toContain('csecret');
    expect(logged).not.toMatch(/Authorization|Bearer/i);
  });

  it('the thrown error carries no token either', async () => {
    http.get.mockReturnValue(
      throwError(() => ({
        response: { status: 401 },
        message: SECRET_ACCESS,
      })),
    );
    const err = await client.validate(SECRET_ACCESS).catch((e) => e);
    expect(err).toBeInstanceOf(TwitchOAuthError);
    expect(err.status).toBe(401);
    expect(JSON.stringify(err) + err.message).not.toContain(SECRET_ACCESS);
  });
});
