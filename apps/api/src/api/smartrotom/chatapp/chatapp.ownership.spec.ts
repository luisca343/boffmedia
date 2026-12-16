import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { PresenceService } from '@api/_utils/sockets/presence.service';
import { SocketsGateway } from '@api/_utils/sockets/sockets.gateway';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ChatappController } from './chatapp.controller';
import { ChatappFacadeService } from './chatapp.facade.service';
import { ChatService } from './services/chat.service';
import { MessageService } from './services/message.service';
import { GroupService } from './services/group.service';
import { CallService } from './services/call.service';
import { BlockService } from './services/block.service';
import { ModerationService } from '@api/boffmedia/moderation/moderation.service';

const PLAYER_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const STRANGER = 'cccccccc-3333-4333-8333-cccccccccccc';

const GROUP = 10; // type 3, members A and B
const DM = 11; // type 2, members A and B
const PUBLIC = 1; // type 0, no member rows
const MSG_GROUP = 100; // message in GROUP
const MSG_PUBLIC = 101; // message in PUBLIC

const CHAT_TYPES: Record<number, number> = { [GROUP]: 3, [DM]: 2, [PUBLIC]: 0 };
const MEMBERS: Record<number, string[]> = {
  [GROUP]: [PLAYER_A, PLAYER_B],
  [DM]: [PLAYER_A, PLAYER_B],
  [PUBLIC]: [],
};
const MESSAGE_CHAT: Record<number, number> = {
  [MSG_GROUP]: GROUP,
  [MSG_PUBLIC]: PUBLIC,
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const chatRepo = { findChatById: jest.fn() };
const memberRepo = {
  findUserInChat: jest.fn(),
  findChatMembers: jest.fn(),
  removeChatMember: jest.fn(),
  addChatMember: jest.fn(),
};
const messageRepo = {
  findChatMessagesAscending: jest.fn(),
  createMessage: jest.fn(),
  findMessageById: jest.fn(),
  findMessageChatId: jest.fn(),
  hasRead: jest.fn(),
  markMessageAsRead: jest.fn(),
  findUnreadMessageIds: jest.fn(),
  markMessagesAsRead: jest.fn(),
  hasReaction: jest.fn(),
  addReaction: jest.fn(),
  removeReaction: jest.fn(),
  findReactionsForMessages: jest.fn(),
  findReadsForMessages: jest.fn(),
  deleteMessage: jest.fn(),
};

const gateway = {
  emitToUuid: jest.fn(),
  users: new Map(),
  server: { emit: jest.fn(), to: jest.fn(() => ({ emit: jest.fn() })) },
};

const onlyMemberEmits = (chatId: number) =>
  gateway.emitToUuid.mock.calls
    .map((c) => c[0])
    .sort()
    .join() === [...MEMBERS[chatId]].sort().join();

/**
 * Before 2026-12-15 any signed-in player could read, write, react to and end
 * calls in chats they were not in, forge system/call rows, kick other
 * members, and every read receipt was broadcast to all sockets. Real facade
 * and services over mocked repositories; only the principal is injected.
 */
describe('ChatappController — ownership (PF1)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ChatappController],
      providers: [
        ChatappFacadeService,
        ChatService,
        MessageService,
        GroupService,
        CallService,
        { provide: Logger, useValue: mockLogger },
        { provide: CHAT_REPOSITORY_TOKEN, useValue: chatRepo },
        { provide: CHAT_MEMBER_REPOSITORY_TOKEN, useValue: memberRepo },
        { provide: CHAT_MESSAGE_REPOSITORY_TOKEN, useValue: messageRepo },
        { provide: CHAT_USER_REPOSITORY_TOKEN, useValue: {} },
        { provide: PresenceService, useValue: {} },
        { provide: SocketsGateway, useValue: gateway },
        { provide: WingullFacadeService, useValue: { globalchat: jest.fn() } },
        { provide: Reflector, useValue: new Reflector() },
        { provide: BlockService, useValue: { assertNotBlocked: jest.fn() } },
        { provide: ModerationService, useValue: { report: jest.fn() } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use((req: any, _res: any, next: any) => {
      req.user = {
        userId: 1,
        username: 'tester',
        roles: [],
        mcUuid: req.headers['x-player'],
      };
      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as never));
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    chatRepo.findChatById.mockImplementation(async (id: number) =>
      id in CHAT_TYPES ? { id, type: CHAT_TYPES[id], name: 'c' } : null,
    );
    memberRepo.findUserInChat.mockImplementation(
      async (chatId: number, uuid: string) =>
        MEMBERS[chatId]?.includes(uuid) ? { uuid } : null,
    );
    memberRepo.findChatMembers.mockImplementation(async (chatId: number) =>
      (MEMBERS[chatId] ?? []).map((uuid) => ({ uuid })),
    );
    messageRepo.findMessageChatId.mockImplementation(
      async (id: number) => MESSAGE_CHAT[id] ?? null,
    );
    messageRepo.findMessageById.mockImplementation(async (id: number) => ({
      id,
      uuid: PLAYER_A,
    }));
    messageRepo.findChatMessagesAscending.mockResolvedValue([]);
    messageRepo.findReadsForMessages.mockResolvedValue([]);
    messageRepo.createMessage.mockResolvedValue({ insertId: 500 });
    messageRepo.hasRead.mockResolvedValue(false);
    messageRepo.findUnreadMessageIds.mockResolvedValue([7, 8]);
    messageRepo.hasReaction.mockResolvedValue(false);
    messageRepo.findReactionsForMessages.mockResolvedValue([
      { emoji: '🔥', uuid: PLAYER_B },
    ]);
    gateway.users = new Map();
  });

  const as = (uuid: string) => ({ 'x-player': uuid });
  const noWrites = () => {
    expect(messageRepo.createMessage).not.toHaveBeenCalled();
    expect(messageRepo.markMessageAsRead).not.toHaveBeenCalled();
    expect(messageRepo.markMessagesAsRead).not.toHaveBeenCalled();
    expect(messageRepo.addReaction).not.toHaveBeenCalled();
    expect(messageRepo.removeReaction).not.toHaveBeenCalled();
  };

  describe('RF-P1 non-members', () => {
    it('GET messages: member 200, non-member 403, no read', async () => {
      await request(app.getHttpServer())
        .get(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(PLAYER_A))
        .expect(200);
      messageRepo.findChatMessagesAscending.mockClear();
      await request(app.getHttpServer())
        .get(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(STRANGER))
        .expect(403);
      expect(messageRepo.findChatMessagesAscending).not.toHaveBeenCalled();
    });

    it('GET messages: a public chat (type 0) is readable by anyone', async () => {
      await request(app.getHttpServer())
        .get(`/smartrotom/chatapp/messages/${PUBLIC}`)
        .set(as(STRANGER))
        .expect(200);
    });

    it('GET messages: unknown chat is 404', async () => {
      await request(app.getHttpServer())
        .get('/smartrotom/chatapp/messages/999')
        .set(as(PLAYER_A))
        .expect(404);
    });

    it('POST messages: member 201, non-member 403 with no write', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, message: 'hi', type: 'text' })
        .expect(201);
      jest.clearAllMocks();
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(STRANGER))
        .send({ uuid: STRANGER, message: 'hi', type: 'text' })
        .expect(403);
      noWrites();
    });

    it('POST messages: a public chat refuses client writes (403)', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${PUBLIC}`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, message: 'hi', type: 'text' })
        .expect(403);
      noWrites();
    });

    it('message read: member 201, non-member 403 with no write', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/read`)
        .set(as(PLAYER_B))
        .send({ messageId: MSG_GROUP, uuid: PLAYER_B })
        .expect(201);
      jest.clearAllMocks();
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/read`)
        .set(as(STRANGER))
        .send({ messageId: MSG_GROUP, uuid: STRANGER })
        .expect(403);
      noWrites();
    });

    it('message read on a public-chat message is refused (403)', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_PUBLIC}/read`)
        .set(as(PLAYER_A))
        .send({ messageId: MSG_PUBLIC, uuid: PLAYER_A })
        .expect(403);
      noWrites();
    });

    it('chat read: member 201, non-member 403 with no write', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/read`)
        .set(as(PLAYER_B))
        .send({ uuid: PLAYER_B })
        .expect(201);
      jest.clearAllMocks();
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/read`)
        .set(as(STRANGER))
        .send({ uuid: STRANGER })
        .expect(403);
      noWrites();
    });

    it('react: member 201, non-member 403 with no write', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/react`)
        .set(as(PLAYER_B))
        .send({ uuid: PLAYER_B, emoji: '🔥' })
        .expect(201);
      jest.clearAllMocks();
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/react`)
        .set(as(STRANGER))
        .send({ uuid: STRANGER, emoji: '🔥' })
        .expect(403);
      noWrites();
    });

    it('call end: member 201 and the row is authored by the caller; non-member 403', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/call/${GROUP}/end`)
        .set(as(PLAYER_A))
        .send({ chatId: GROUP, startTime: Date.now() - 5000 })
        .expect(201);
      expect(messageRepo.createMessage).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'call', senderUUID: PLAYER_A }),
      );
      jest.clearAllMocks();
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/call/${GROUP}/end`)
        .set(as(STRANGER))
        .send({ chatId: GROUP, startTime: Date.now() - 5000 })
        .expect(403);
      noWrites();
    });
  });

  describe('RF-P2 forged kinds', () => {
    it.each(['system', 'call', 'chat', 'nonsense'])(
      'a member posting type %s gets 400 and nothing is written',
      async (type) => {
        const res = await request(app.getHttpServer())
          .post(`/smartrotom/chatapp/messages/${GROUP}`)
          .set(as(PLAYER_A))
          .send({ uuid: PLAYER_A, message: 'x', type });
        expect(res.status).toBe(400);
        noWrites();
        expect(chatRepo.findChatById).not.toHaveBeenCalled();
      },
    );

    it.each(['text', 'emoji', 'sticker', 'waypoint', 'document', 'video'])(
      'a member may still post type %s',
      async (type) => {
        await request(app.getHttpServer())
          .post(`/smartrotom/chatapp/messages/${DM}`)
          .set(as(PLAYER_A))
          .send({ uuid: PLAYER_A, message: 'x', type })
          .expect(201);
      },
    );
  });

  describe('RF-P3 group kick', () => {
    it('removing another member is 403 and nothing is removed', async () => {
      await request(app.getHttpServer())
        .delete(`/smartrotom/chatapp/group/${GROUP}/member/${PLAYER_B}`)
        .set(as(PLAYER_A))
        .send({ groupId: GROUP, uuid: PLAYER_B, requestingUserUuid: PLAYER_A })
        .expect(403);
      expect(memberRepo.removeChatMember).not.toHaveBeenCalled();
    });

    it('a member can leave with their own uuid', async () => {
      await request(app.getHttpServer())
        .delete(`/smartrotom/chatapp/group/${GROUP}/member/${PLAYER_A}`)
        .set(as(PLAYER_A))
        .send({ groupId: GROUP, uuid: PLAYER_A, requestingUserUuid: PLAYER_A })
        .expect(200);
      expect(memberRepo.removeChatMember).toHaveBeenCalledWith(GROUP, PLAYER_A);
    });
  });

  describe('SL1 message response and delete event', () => {
    it('POST messages returns the saved message with its type', async () => {
      const res = await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, message: 'hi', type: 'sticker' })
        .expect(201);
      expect(res.body).toEqual(
        expect.objectContaining({
          id: 500,
          type: 'sticker',
          text: 'hi',
          uuid: PLAYER_A,
        }),
      );
    });

    it('deleting a message emits chat:message:deleted to the members only, after the delete', async () => {
      await request(app.getHttpServer())
        .delete(`/smartrotom/chatapp/message/${MSG_GROUP}`)
        .set(as(PLAYER_A))
        .send({ messageId: MSG_GROUP, uuid: PLAYER_A })
        .expect(200);
      expect(messageRepo.deleteMessage).toHaveBeenCalledWith(MSG_GROUP);
      expect(onlyMemberEmits(GROUP)).toBe(true);
      expect(gateway.emitToUuid).toHaveBeenCalledWith(
        PLAYER_B,
        'chat:message:deleted',
        { chatId: GROUP, messageId: MSG_GROUP },
      );
      expect(gateway.server.emit).not.toHaveBeenCalled();
      expect(
        messageRepo.deleteMessage.mock.invocationCallOrder[0],
      ).toBeLessThan(gateway.emitToUuid.mock.invocationCallOrder[0]);
    });

    it('a failed delete (not the author) emits nothing', async () => {
      await request(app.getHttpServer())
        .delete(`/smartrotom/chatapp/message/${MSG_GROUP}`)
        .set(as(PLAYER_B))
        .send({ messageId: MSG_GROUP, uuid: PLAYER_B })
        .expect(403);
      expect(messageRepo.deleteMessage).not.toHaveBeenCalled();
      expect(gateway.emitToUuid).not.toHaveBeenCalled();
    });
  });

  describe('RF-P4 event scope', () => {
    it('a reaction reaches only the chat members, never server.emit', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/react`)
        .set(as(PLAYER_B))
        .send({ uuid: PLAYER_B, emoji: '🔥' })
        .expect(201);
      expect(onlyMemberEmits(GROUP)).toBe(true);
      expect(gateway.emitToUuid).toHaveBeenCalledWith(
        PLAYER_A,
        'chat:reaction',
        expect.objectContaining({ chatId: GROUP, messageId: MSG_GROUP }),
      );
      expect(gateway.server.emit).not.toHaveBeenCalled();
    });

    it('a message read reaches only the chat members and carries the chatId', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/read`)
        .set(as(PLAYER_B))
        .send({ messageId: MSG_GROUP, uuid: PLAYER_B })
        .expect(201);
      expect(onlyMemberEmits(GROUP)).toBe(true);
      expect(gateway.emitToUuid).toHaveBeenCalledWith(PLAYER_A, 'chat:read', {
        chatId: GROUP,
        messageId: MSG_GROUP,
        uuid: PLAYER_B,
      });
      expect(gateway.server.emit).not.toHaveBeenCalled();
    });

    it('a chat read reaches only the chat members', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/read`)
        .set(as(PLAYER_B))
        .send({ uuid: PLAYER_B })
        .expect(201);
      expect(onlyMemberEmits(GROUP)).toBe(true);
      expect(gateway.emitToUuid).toHaveBeenCalledWith(
        PLAYER_A,
        'chat:read:bulk',
        { chatId: GROUP, messageIds: [7, 8], uuid: PLAYER_B },
      );
      expect(gateway.emitToUuid).not.toHaveBeenCalledWith(
        STRANGER,
        expect.anything(),
        expect.anything(),
      );
      expect(gateway.server.emit).not.toHaveBeenCalled();
    });
  });
  describe('RF-P4 chat id 1 is an ordinary chat', () => {
    it('a message to chat 1 reaches its members only, never every online socket', async () => {
      const facade = app.get(ChatappFacadeService);
      const groups = app.get(GroupService);
      jest
        .spyOn(groups, 'getGroupById')
        .mockResolvedValue({ members: [{ uuid: PLAYER_A }] } as never);
      const to = jest.fn(() => ({ emit: jest.fn() }));
      gateway.server.to = to as never;
      gateway.users = new Map([
        [PLAYER_A, { uuid: PLAYER_A, socketId: 'sock-a' }],
        [STRANGER, { uuid: STRANGER, socketId: 'sock-stranger' }],
      ]) as never;

      await (
        facade as unknown as {
          emitMessageToChat: (...args: unknown[]) => Promise<void>;
        }
      ).emitMessageToChat(
        1,
        500,
        { text: 'nota privada' },
        { uuid: PLAYER_A, type: 'text' },
      );

      expect(to).not.toHaveBeenCalledWith('sock-stranger');
      gateway.users = new Map() as never;
    });
  });
  describe('SL3 report body', () => {
    it('accepts the server field every web helper adds', async () => {
      const res = await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_GROUP}/report`)
        .set(as(PLAYER_B))
        .send({
          reason: 'spam',
          server: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365',
        });
      expect(res.status).not.toBe(400);
    });
  });
});
