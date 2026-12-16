import { env } from '@/config/env';
import { DmNoticeService, DM_NOTICE_WINDOW_MS } from './dm-notice.service';

jest.mock('@/config/env', () => ({
  env: { CHATAPP_DM_INGAME_NOTICE: true },
}));

const A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const CHAT = 11;

function setup() {
  const logger = { warn: jest.fn() };
  const presence = { get: jest.fn(() => 'ingame') };
  const wingull = { sendMessage: jest.fn(async () => ({})) };
  const blocks = { isBlockedEitherWay: jest.fn(async () => false) };
  const members = {
    findMemberFlags: jest.fn(async () => ({ pinned: false, muted: false })),
  };
  const users = {
    findUserByUuid: jest.fn(async () => ({ uuid: A, username: 'Ana' })),
  };
  const service = new DmNoticeService(
    logger as never,
    presence as never,
    wingull as never,
    blocks as never,
    members as never,
    users as never,
  );
  return { service, logger, presence, wingull, blocks, members };
}

describe('DmNoticeService (SL9)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    (env as any).CHATAPP_DM_INGAME_NOTICE = true;
  });
  afterEach(() => jest.useRealTimers());

  it('sends one line with the sender name and no message text', async () => {
    const { service, wingull } = setup();
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).toHaveBeenCalledTimes(1);
    expect(wingull.sendMessage).toHaveBeenCalledWith(
      B,
      'Nuevo mensaje de Ana en ChatApp',
    );
  });

  it('does nothing when the flag is off', async () => {
    (env as any).CHATAPP_DM_INGAME_NOTICE = false;
    const { service, wingull, presence } = setup();
    await service.notify(CHAT, A, [B]);
    expect(presence.get).not.toHaveBeenCalled();
    expect(wingull.sendMessage).not.toHaveBeenCalled();
  });

  it('skips a recipient who is not in game', async () => {
    const { service, wingull, presence } = setup();
    presence.get.mockReturnValue('online');
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).not.toHaveBeenCalled();
  });

  it('skips a muted chat', async () => {
    const { service, wingull, members } = setup();
    members.findMemberFlags.mockResolvedValue({ pinned: false, muted: true });
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).not.toHaveBeenCalled();
  });

  it('skips when a block exists', async () => {
    const { service, wingull, blocks } = setup();
    blocks.isBlockedEitherWay.mockResolvedValue(true);
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).not.toHaveBeenCalled();
  });

  it('throttles one notice per pair per 5 minutes', async () => {
    const { service, wingull } = setup();
    await service.notify(CHAT, A, [B]);
    jest.advanceTimersByTime(DM_NOTICE_WINDOW_MS - 1000);
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1000);
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).toHaveBeenCalledTimes(2);
  });

  it('sends one notice for a burst of messages sent together', async () => {
    const { service, wingull } = setup();
    await Promise.all([
      service.notify(CHAT, A, [B]),
      service.notify(CHAT, A, [B]),
      service.notify(CHAT, A, [B]),
    ]);
    expect(wingull.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('a skipped notice does not use up the window', async () => {
    const { service, wingull, presence } = setup();
    presence.get.mockReturnValueOnce('online');
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).not.toHaveBeenCalled();
    await service.notify(CHAT, A, [B]);
    expect(wingull.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('does not throttle the other direction', async () => {
    const { service, wingull } = setup();
    await service.notify(CHAT, A, [B]);
    await service.notify(CHAT, B, [A]);
    expect(wingull.sendMessage).toHaveBeenCalledTimes(2);
  });

  it('prunes expired pairs so the map cannot grow without bound', async () => {
    const { service } = setup();
    await service.notify(CHAT, A, [B]);
    expect((service as any).lastSent.size).toBe(1);
    jest.advanceTimersByTime(DM_NOTICE_WINDOW_MS);
    await service.notify(CHAT, B, [A]);
    expect((service as any).lastSent.size).toBe(1);
    expect((service as any).lastSent.has(`${A}>${B}`)).toBe(false);
  });

  it('returns normally when the game server rejects', async () => {
    const { service, wingull, logger } = setup();
    wingull.sendMessage.mockRejectedValue(new Error('WINGULL down'));
    await expect(service.notify(CHAT, A, [B])).resolves.toBeUndefined();
    await Promise.resolve();
    await Promise.resolve();
    expect(logger.warn).toHaveBeenCalled();
  });

  it('returns normally when a check throws', async () => {
    const { service, wingull, logger, members } = setup();
    members.findMemberFlags.mockRejectedValue(new Error('db'));
    await expect(service.notify(CHAT, A, [B])).resolves.toBeUndefined();
    expect(wingull.sendMessage).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalled();
  });

  it('sends nothing when there is no recipient (not a DM)', async () => {
    const { service, wingull } = setup();
    await service.notify(CHAT, A, []);
    expect(wingull.sendMessage).not.toHaveBeenCalled();
  });
});
