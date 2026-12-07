import { Logger } from '@nestjs/common';
import { TwitchLinkService, PendingTwitchLink } from './twitch-link.service';

const mockEnv: Record<string, string | undefined> = {
  NODE_ENV: 'development',
};
jest.mock('@/config/env', () => ({
  get env() {
    return mockEnv;
  },
}));

const ACCESS = 'plain-access-token-xyz';
const REFRESH = 'plain-refresh-token-xyz';
const GOOD_REDIRECT = 'https://boffmedia.es/api/twitch/link/callback';

describe('TwitchLinkService', () => {
  let repo: Record<string, jest.Mock>;
  let oauth: Record<string, jest.Mock>;
  let service: TwitchLinkService;

  const pending = () => new PendingTwitchLink('42', 'ash');

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    repo = {
      upsertLink: jest.fn(),
      setWallConsent: jest.fn(),
      findSummary: jest.fn(),
      unlinkTx: jest.fn(),
      deleteByUser: jest.fn(),
      listWallCreators: jest.fn(),
    };
    oauth = {
      isConfigured: jest.fn().mockReturnValue(true),
      exchangeCode: jest.fn().mockResolvedValue({
        accessToken: ACCESS,
        refreshToken: REFRESH,
        expiresIn: 3600,
        scopes: ['user:read:email'],
      }),
      validate: jest.fn().mockResolvedValue({
        userId: '42',
        login: 'ash',
        scopes: ['user:read:email'],
        expiresIn: 3600,
      }),
    };
    service = new TwitchLinkService(repo as never, oauth as never);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('redirect allow-list', () => {
    it.each([
      'https://evil.example/api/twitch/link/callback',
      'https://boffmedia.es.evil.example/api/twitch/link/callback',
      'https://boffmedia.es/other/path',
      'https://boffmedia.es/api/twitch/link/callback?x=1',
      'https://boffmedia.es/api/twitch/link/callback#frag',
      'https://user:pw@boffmedia.es/api/twitch/link/callback',
      'not a url',
      'http://boffmedia.es/api/twitch/link/callback',
    ])('rejects %s before any exchange', async (uri) => {
      await expect(service.exchangeForLink('code', uri)).rejects.toMatchObject({
        code: 'MEDIA_TWITCH_REDIRECT_INVALID',
      });
      expect(oauth.exchangeCode).not.toHaveBeenCalled();
    });

    it('accepts an allowed origin plus the callback path', async () => {
      const out = await service.exchangeForLink('code', GOOD_REDIRECT);
      expect(out.twitchId).toBe('42');
      expect(oauth.exchangeCode).toHaveBeenCalledWith('code', GOOD_REDIRECT);
    });

    it('accepts a dev origin outside production and refuses it in production', async () => {
      const dev = 'http://localhost:3000/api/twitch/link/callback';
      await expect(service.exchangeForLink('c', dev)).resolves.toBeDefined();
      mockEnv.NODE_ENV = 'production';
      await expect(service.exchangeForLink('c', dev)).rejects.toMatchObject({
        code: 'MEDIA_TWITCH_REDIRECT_INVALID',
      });
      mockEnv.NODE_ENV = 'development';
    });
  });

  it('maps any upstream failure to MEDIA_TWITCH_OAUTH_FAILED', async () => {
    oauth.exchangeCode.mockRejectedValue(new Error(`boom ${ACCESS}`));
    const err = await service
      .exchangeForLink('c', GOOD_REDIRECT)
      .catch((e) => e);
    expect(err.code).toBe('MEDIA_TWITCH_OAUTH_FAILED');
    expect(err.message).not.toContain(ACCESS);
  });

  it('answers MEDIA_UPSTREAM_NOT_CONFIGURED when Twitch credentials are unset', async () => {
    oauth.isConfigured.mockReturnValue(false);
    await expect(
      service.exchangeForLink('c', GOOD_REDIRECT),
    ).rejects.toMatchObject({ code: 'MEDIA_UPSTREAM_NOT_CONFIGURED' });
  });

  describe('saveLink', () => {
    it('stores the login and the consent chosen', async () => {
      const out = await service.saveLink(7, pending(), true);
      expect(repo.upsertLink).toHaveBeenCalledWith({
        userId: 7,
        login: 'ash',
        wallConsent: true,
      });
      expect(out).toEqual({ login: 'ash', wallConsent: true });
    });

    it('consent false is stored as false (default off)', async () => {
      await service.saveLink(7, pending(), false);
      expect(repo.upsertLink.mock.calls[0][0].wallConsent).toBe(false);
    });
  });

  describe('setWallConsent', () => {
    it('updates an existing row', async () => {
      repo.setWallConsent.mockResolvedValue(true);
      repo.findSummary.mockResolvedValue({ login: 'ash', wallConsent: true });
      await expect(service.setWallConsent(7, true)).resolves.toEqual({
        login: 'ash',
        wallConsent: true,
      });
    });

    it('404s MEDIA_TWITCH_NOT_LINKED with no row and no legacy context', async () => {
      repo.setWallConsent.mockResolvedValue(false);
      await expect(service.setWallConsent(7, true)).rejects.toMatchObject({
        code: 'MEDIA_TWITCH_NOT_LINKED',
      });
    });

    it('creates the row for a pre-P2 link through the login lookup', async () => {
      repo.setWallConsent.mockResolvedValue(false);
      const resolveLogin = jest.fn().mockResolvedValue('ash');
      await service.setWallConsent(7, true, { twitchId: '42', resolveLogin });
      expect(resolveLogin).toHaveBeenCalledWith('42');
      expect(repo.upsertLink.mock.calls[0][0]).toMatchObject({
        userId: 7,
        login: 'ash',
        wallConsent: true,
      });
    });
  });

  it('summary returns login and consent only', async () => {
    repo.findSummary.mockResolvedValue({
      userId: 7,
      login: 'ash',
      wallConsent: false,
    });
    await expect(service.summary(7)).resolves.toEqual({
      login: 'ash',
      wallConsent: false,
    });
    repo.findSummary.mockResolvedValue(undefined);
    await expect(service.summary(8)).resolves.toBeNull();
  });

  it('unlink deletes the row and the twitch id through one repository transaction', async () => {
    await service.unlink(7);
    expect(repo.unlinkTx).toHaveBeenCalledWith(7);
  });

  it('deleteForUser removes the leftover row', async () => {
    await service.deleteForUser(7);
    expect(repo.deleteByUser).toHaveBeenCalledWith(7);
  });
});
