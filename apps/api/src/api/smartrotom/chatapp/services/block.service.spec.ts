import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  REPORT_REASON,
  REPORTABLE_CONTENT,
} from '@/_db/schema/BoffMediaModeration';
import { ChatappFacadeService, reportExcerpt } from '../chatapp.facade.service';
import { ChatService } from './chat.service';
import { GroupService } from './group.service';
import { BlockService } from './block.service';

const A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const C = 'cccccccc-3333-4333-8333-cccccccccccc';

/** Set of "blocker>blocked" pairs standing in for the table. */
function fakeBlockRepo(pairs: string[] = []) {
  const set = new Set(pairs);
  return {
    findBlockedBy: jest.fn(async () => []),
    putBlock: jest.fn(async (a: string, b: string) => {
      set.add(`${a}>${b}`);
    }),
    deleteBlock: jest.fn(async (a: string, b: string) => {
      set.delete(`${a}>${b}`);
    }),
    isBlockedEitherWay: jest.fn(
      async (a: string, b: string) =>
        set.has(`${a}>${b}`) || set.has(`${b}>${a}`),
    ),
    isAnyBlockedEitherWay: jest.fn(async (actor: string, others: string[]) =>
      others.some((o) => set.has(`${actor}>${o}`) || set.has(`${o}>${actor}`)),
    ),
  };
}

describe('BlockService', () => {
  const userRepo = { findUserByUuid: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findUserByUuid.mockResolvedValue({ uuid: B, username: 'b' });
  });

  it('refuses to block yourself with a 400 and writes nothing', async () => {
    const repo = fakeBlockRepo();
    const service = new BlockService(repo, userRepo);
    await expect(service.block(A, A)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.putBlock).not.toHaveBeenCalled();
  });

  it('refuses an unknown target with a 404', async () => {
    userRepo.findUserByUuid.mockResolvedValue(null);
    const repo = fakeBlockRepo();
    await expect(
      new BlockService(repo, userRepo).block(A, B),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.putBlock).not.toHaveBeenCalled();
  });

  it('block and unblock go to the repository with the actor first', async () => {
    const repo = fakeBlockRepo();
    const service = new BlockService(repo, userRepo);
    await service.block(A, B);
    expect(repo.putBlock).toHaveBeenCalledWith(A, B);
    await service.unblock(A, B);
    expect(repo.deleteBlock).toHaveBeenCalledWith(A, B);
  });

  it.each([
    ['blocker acts', A, B],
    ['blocked acts', B, A],
  ])(
    'assertNotBlocked answers 403 CHAT_BLOCKED when %s',
    async (_n, actor, other) => {
      const service = new BlockService(fakeBlockRepo([`${A}>${B}`]), userRepo);
      const error = await service
        .assertNotBlocked(actor, [other])
        .catch((e) => e);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(error.getResponse()).toMatchObject({
        code: ApiErrorCode.CHAT_BLOCKED,
        userMessage: 'No puedes escribir a este jugador.',
      });
    },
  );

  it('assertNotBlocked passes for an unrelated pair and ignores the actor itself', async () => {
    const service = new BlockService(fakeBlockRepo([`${A}>${B}`]), userRepo);
    await expect(service.assertNotBlocked(A, [A, C])).resolves.toBeUndefined();
    await expect(service.assertNotBlocked(C, [])).resolves.toBeUndefined();
  });
});

describe('block enforcement', () => {
  const logger = { log: jest.fn(), error: jest.fn() } as never;
  const chatRepo = {
    findChatById: jest.fn(),
    findChatByName: jest.fn(),
    createChat: jest.fn(),
    findUserChats: jest.fn(),
  };
  const memberRepo = {
    findUserInChat: jest.fn(),
    addChatMember: jest.fn(),
    findChatMembers: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    chatRepo.findChatByName.mockResolvedValue(null);
    chatRepo.createChat.mockResolvedValue({ insertId: 7 });
  });

  const chatService = (pairs: string[]) =>
    new ChatService(
      logger,
      chatRepo as never,
      memberRepo as never,
      new BlockService(fakeBlockRepo(pairs), { findUserByUuid: jest.fn() }),
    );

  it.each([
    ['creator blocked the invitee', `${A}>${B}`],
    ['invitee blocked the creator', `${B}>${A}`],
  ])('createChat refuses a DM when the %s', async (_n, pair) => {
    await expect(
      chatService([pair]).createChat({ player: A, users: [B], name: '' }),
    ).rejects.toMatchObject({
      response: { code: ApiErrorCode.CHAT_BLOCKED },
    });
    expect(chatRepo.createChat).not.toHaveBeenCalled();
  });

  it('createChat refuses a group that includes someone blocked with the creator', async () => {
    await expect(
      chatService([`${B}>${A}`]).createChat({
        player: A,
        users: [B, C],
        name: 'g',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(chatRepo.createChat).not.toHaveBeenCalled();
  });

  it('createChat still works for an unblocked pair and for saved messages', async () => {
    const service = chatService([`${B}>${C}`]);
    await expect(
      service.createChat({ player: A, users: [B], name: '' }),
    ).resolves.toBe(7);
    chatRepo.findUserChats.mockResolvedValue([]);
    await expect(
      service.createChat({ player: A, users: [], name: 'Mensajes Guardados' }),
    ).resolves.toBe(7);
  });

  it.each([
    ['actor blocked target', `${A}>${C}`],
    ['target blocked actor', `${C}>${A}`],
  ])('addMemberToGroup refuses when the %s', async (_n, pair) => {
    chatRepo.findChatById.mockResolvedValue({ id: 5, type: 3 });
    memberRepo.findUserInChat.mockImplementation(
      async (_c: number, u: string) =>
        u === A ? { uuid: A, role: 'admin' } : null,
    );
    const groups = new GroupService(
      chatRepo as never,
      memberRepo as never,
      {} as never,
      {} as never,
      {} as never,
      new BlockService(fakeBlockRepo([pair]), { findUserByUuid: jest.fn() }),
      {} as never,
    );
    await expect(groups.addMemberToGroup(5, C, A)).rejects.toMatchObject({
      response: { code: ApiErrorCode.CHAT_BLOCKED },
    });
    expect(memberRepo.addChatMember).not.toHaveBeenCalled();
  });
});

describe('ChatappFacadeService messages and reports', () => {
  const logger = { log: jest.fn(), error: jest.fn() } as never;
  const chat = { assertCanWrite: jest.fn(), assertCanRead: jest.fn() };
  const messages = { createMessage: jest.fn() };
  const msgRepo = { findMessageChatId: jest.fn(), findMessageById: jest.fn() };
  const memberRepo = { findChatMembers: jest.fn() };
  const moderation = { report: jest.fn() };
  const gateway = { emitToUuid: jest.fn(), users: new Map(), server: {} };

  const facade = (pairs: string[]) =>
    new ChatappFacadeService(
      logger,
      chat as unknown as ChatService,
      messages as never,
      {} as never,
      {} as never,
      new BlockService(fakeBlockRepo(pairs), { findUserByUuid: jest.fn() }),
      moderation as never,
      gateway as never,
      {} as never,
      msgRepo as never,
      memberRepo as never,
      {} as never,
      { notify: jest.fn() } as never,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    memberRepo.findChatMembers.mockResolvedValue([{ uuid: A }, { uuid: B }]);
    messages.createMessage.mockResolvedValue({
      messageId: 1,
      message: { text: 'hi', date: new Date(), uuid: A },
    });
  });

  it.each([
    ['sender blocked the other side', `${A}>${B}`],
    ['the other side blocked the sender', `${B}>${A}`],
  ])('a DM message is refused with CHAT_BLOCKED when %s', async (_n, pair) => {
    chat.assertCanWrite.mockResolvedValue({ id: 3, type: 2 });
    await expect(
      facade([pair]).createMessage(3, { uuid: A, message: 'hi', type: 'text' }),
    ).rejects.toMatchObject({ response: { code: ApiErrorCode.CHAT_BLOCKED } });
    expect(messages.createMessage).not.toHaveBeenCalled();
  });

  it('a group message is delivered even with a block between two members', async () => {
    chat.assertCanWrite.mockResolvedValue({ id: 4, type: 3 });
    await expect(
      facade([`${B}>${A}`]).createMessage(4, {
        uuid: A,
        message: 'hi',
        type: 'text',
      }),
    ).resolves.toBeDefined();
    expect(messages.createMessage).toHaveBeenCalled();
  });

  describe('reportMessage', () => {
    beforeEach(() => {
      msgRepo.findMessageChatId.mockResolvedValue(3);
      chat.assertCanRead.mockResolvedValue({ id: 3, type: 2 });
      msgRepo.findMessageById.mockResolvedValue({
        id: 50,
        uuid: B,
        type: 'text',
        content: 'eres tonto',
      });
      moderation.report.mockResolvedValue({
        received: true,
        duplicate: false,
        reportId: 9,
      });
    });

    it('files through the dedicated entry with the reason map and an excerpt in detail', async () => {
      const out = await facade([]).reportMessage(50, 77, A, 'harassment');
      expect(out).toEqual({ reportId: 9, duplicate: false });
      expect(moderation.report).toHaveBeenCalledWith(
        77,
        {
          contentType: REPORTABLE_CONTENT.CHAT_MESSAGE,
          contentId: '50',
          reason: REPORT_REASON.HARASSMENT,
          detail: 'Acoso o insultos · «eres tonto»',
        },
        { dedicatedEntry: true },
      );
    });

    it.each([
      ['spam', REPORT_REASON.SPAM],
      ['harassment', REPORT_REASON.HARASSMENT],
      ['inappropriate', REPORT_REASON.OTHER],
      ['impersonation', REPORT_REASON.OTHER],
    ] as const)('maps %s to %s', async (reason, mapped) => {
      await facade([]).reportMessage(50, 77, A, reason);
      expect(moderation.report.mock.calls[0][1].reason).toBe(mapped);
    });

    it('a non-member is refused (403) before anything is filed', async () => {
      chat.assertCanRead.mockRejectedValue(new ForbiddenException('no'));
      await expect(
        facade([]).reportMessage(50, 77, C, 'spam'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(moderation.report).not.toHaveBeenCalled();
    });

    it('your own message is refused (400)', async () => {
      await expect(
        facade([]).reportMessage(50, 77, B, 'spam'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(moderation.report).not.toHaveBeenCalled();
    });

    it('a repeat is acknowledged as a duplicate', async () => {
      moderation.report.mockResolvedValue({
        received: true,
        duplicate: true,
        reportId: 9,
      });
      await expect(
        facade([]).reportMessage(50, 77, A, 'spam'),
      ).resolves.toEqual({
        reportId: 9,
        duplicate: true,
      });
    });
  });
});

describe('reportExcerpt', () => {
  it('copies text-like kinds and collapses whitespace', () => {
    expect(reportExcerpt('text', ' hola \n  mundo ')).toBe('hola mundo');
    expect(reportExcerpt(undefined, 'sin tipo')).toBe('sin tipo');
    expect(reportExcerpt('emoji', '😀')).toBe('😀');
  });

  it('never copies the raw payload of other kinds', () => {
    expect(reportExcerpt('image', '/uploads/chat/a.png')).toBe('[Foto]');
    expect(reportExcerpt('waypoint', '{"x":1,"z":2}')).toBe('[Ubicación]');
    expect(reportExcerpt('sticker', '{"id":"s1"}')).toBe('[Sticker]');
    expect(reportExcerpt('mystery', '{"a":1}')).toBe('[Mensaje no compatible]');
  });

  it('cuts to 400 characters including the ellipsis', () => {
    const out = reportExcerpt('text', 'x'.repeat(900));
    expect(Array.from(out)).toHaveLength(400);
    expect(out.endsWith('…')).toBe(true);
  });
});
