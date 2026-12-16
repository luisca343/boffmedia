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
  CHAT_MEET_REPOSITORY_TOKEN,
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
import { DmNoticeService } from './services/dm-notice.service';
import { ModuleRef } from '@nestjs/core';
import { ModerationService } from '@api/boffmedia/moderation/moderation.service';

const PLAYER_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const STRANGER = 'cccccccc-3333-4333-8333-cccccccccccc';

const GROUP = 10; // type 3, members A and B
const DM = 11; // type 2, members A and B
const SAVED = 12; // type 1, member A only
const PUBLIC = 1; // type 0, no member rows
const MSG_GROUP = 100; // message in GROUP
const MSG_PUBLIC = 101; // message in PUBLIC

const CHAT_TYPES: Record<number, number> = {
  [GROUP]: 3,
  [DM]: 2,
  [PUBLIC]: 0,
  [SAVED]: 1,
};
const MEMBERS: Record<number, string[]> = {
  [GROUP]: [PLAYER_A, PLAYER_B],
  [DM]: [PLAYER_A, PLAYER_B],
  [PUBLIC]: [],
  [SAVED]: [PLAYER_A],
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

const chatRepo = {
  findChatById: jest.fn(),
  findChatByTypeAndDescription: jest.fn(),
  createChat: jest.fn(),
};
const memberRepo = {
  findUserInChat: jest.fn(),
  findChatMembers: jest.fn(),
  removeChatMember: jest.fn(),
  addChatMember: jest.fn(),
  setPinned: jest.fn(),
  setMuted: jest.fn(),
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

const meetRepo = {
  upsertAnswer: jest.fn(),
  deleteAnswer: jest.fn(),
  findAnswersForMessages: jest.fn(),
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
        { provide: CHAT_MEET_REPOSITORY_TOKEN, useValue: meetRepo },
        { provide: PresenceService, useValue: {} },
        { provide: SocketsGateway, useValue: gateway },
        { provide: WingullFacadeService, useValue: { globalchat: jest.fn() } },
        { provide: Reflector, useValue: new Reflector() },
        { provide: BlockService, useValue: { assertNotBlocked: jest.fn() } },
        { provide: ModerationService, useValue: { report: jest.fn() } },
        { provide: ModuleRef, useValue: { get: jest.fn() } },
        { provide: DmNoticeService, useValue: { notify: jest.fn() } },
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
    meetRepo.findAnswersForMessages.mockResolvedValue([]);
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

    it('message read in a public chat (Megafonía) is allowed and emits no receipt', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_PUBLIC}/read`)
        .set(as(PLAYER_A))
        .send({ messageId: MSG_PUBLIC, uuid: PLAYER_A })
        .expect(201);
      expect(messageRepo.markMessageAsRead).toHaveBeenCalledWith(
        MSG_PUBLIC,
        PLAYER_A,
      );
      expect(gateway.emitToUuid).not.toHaveBeenCalled();
    });

    it('chat read in a public chat (Megafonía) is allowed and emits no receipt', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${PUBLIC}/read`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A })
        .expect(201);
      expect(messageRepo.markMessagesAsRead).toHaveBeenCalledWith(
        [7, 8],
        PLAYER_A,
      );
      expect(gateway.emitToUuid).not.toHaveBeenCalled();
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
    it.each(['system', 'call', 'chat', 'announcement', 'nonsense'])(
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

  describe('SL5 Megafonía pin and mute', () => {
    it('pin on a public chat creates the caller row first', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${PUBLIC}/pin`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, pinned: true })
        .expect(201);
      expect(memberRepo.addChatMember).toHaveBeenCalledWith(
        PUBLIC,
        PLAYER_A,
        'member',
      );
      expect(memberRepo.setPinned).toHaveBeenCalledWith(PUBLIC, PLAYER_A, true);
    });

    it('mute on a public chat keeps an existing row and does not duplicate it', async () => {
      MEMBERS[PUBLIC] = [PLAYER_A];
      try {
        await request(app.getHttpServer())
          .post(`/smartrotom/chatapp/chat/${PUBLIC}/mute`)
          .set(as(PLAYER_A))
          .send({ uuid: PLAYER_A, muted: true })
          .expect(201);
      } finally {
        MEMBERS[PUBLIC] = [];
      }
      expect(memberRepo.addChatMember).not.toHaveBeenCalled();
      expect(memberRepo.setMuted).toHaveBeenCalledWith(PUBLIC, PLAYER_A, true);
    });

    it('pin on a group by a non-member is 403 and never creates a row', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/pin`)
        .set(as(STRANGER))
        .send({ uuid: STRANGER, pinned: true })
        .expect(403);
      expect(memberRepo.addChatMember).not.toHaveBeenCalled();
      expect(memberRepo.setPinned).not.toHaveBeenCalled();
    });

    it('mute on a group by a non-member is 403 and writes nothing', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/mute`)
        .set(as(STRANGER))
        .send({ uuid: STRANGER, muted: true })
        .expect(403);
      expect(memberRepo.addChatMember).not.toHaveBeenCalled();
      expect(memberRepo.setMuted).not.toHaveBeenCalled();
    });

    it('a member can still pin and mute a group', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/pin`)
        .set(as(PLAYER_B))
        .send({ uuid: PLAYER_B, pinned: true })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/chat/${GROUP}/mute`)
        .set(as(PLAYER_B))
        .send({ uuid: PLAYER_B, muted: true })
        .expect(201);
      expect(memberRepo.setPinned).toHaveBeenCalledWith(GROUP, PLAYER_B, true);
      expect(memberRepo.setMuted).toHaveBeenCalledWith(GROUP, PLAYER_B, true);
    });

    it('pin on an unknown chat is 404', async () => {
      await request(app.getHttpServer())
        .post('/smartrotom/chatapp/chat/999/pin')
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, pinned: true })
        .expect(404);
      expect(memberRepo.setPinned).not.toHaveBeenCalled();
    });

    it('having pinned does not let the player write into the public chat', async () => {
      MEMBERS[PUBLIC] = [PLAYER_A];
      try {
        await request(app.getHttpServer())
          .post(`/smartrotom/chatapp/messages/${PUBLIC}`)
          .set(as(PLAYER_A))
          .send({ uuid: PLAYER_A, message: 'hi', type: 'text' })
          .expect(403);
      } finally {
        MEMBERS[PUBLIC] = [];
      }
      noWrites();
    });
  });

  describe('SL5 postAnnouncement', () => {
    it('inserts an announcement row and emits chat:message to every connected player', async () => {
      chatRepo.findChatByTypeAndDescription.mockResolvedValue({
        id: PUBLIC,
        type: 0,
      });
      gateway.users = new Map([
        [PLAYER_A, { uuid: PLAYER_A, socketId: 's1' }],
        [STRANGER, { uuid: STRANGER, socketId: 's2' }],
      ]);
      const facade = app.get(ChatappFacadeService);
      await facade.postAnnouncement(PLAYER_B, 'Alcaldía', 'hola');
      expect(messageRepo.createMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          chatId: PUBLIC,
          type: 'announcement',
          senderUUID: PLAYER_B,
          content: JSON.stringify({ speaker: 'Alcaldía', text: 'hola' }),
        }),
      );
      const targets = gateway.emitToUuid.mock.calls.map((c) => c[0]).sort();
      expect(targets).toEqual([PLAYER_A, STRANGER].sort());
      expect(gateway.emitToUuid.mock.calls[0][1]).toBe('chat:message');
      expect(gateway.emitToUuid.mock.calls[0][2]).toEqual(
        expect.objectContaining({
          chatId: PUBLIC,
          type: 'announcement',
          uuid: PLAYER_B,
          editedAt: null,
          replyTo: null,
        }),
      );
    });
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

    it('a Megafonía announcement (type 0) cannot be reported: 403, nothing filed', async () => {
      const moderation = app.get(ModerationService);
      const res = await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/message/${MSG_PUBLIC}/report`)
        .set(as(PLAYER_B))
        .send({ reason: 'spam' })
        .expect(403);
      expect(res.body.code).toBe('CHAT_NOT_MEMBER');
      expect(moderation.report).not.toHaveBeenCalled();
    });
  });

  describe('SL6 Quedada', () => {
    const meet = JSON.stringify({
      title: 'Raid',
      startsAt: '2026-12-20T18:30:00.000Z',
      place: { name: 'Spawn', x: 1, y: 64, z: 2, dimension: 'overworld' },
    });
    const answerUrl = `/smartrotom/chatapp/message/${MSG_GROUP}/answer`;

    it('POST meet in Mensajes guardados (type 1) is refused with no write', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${SAVED}`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, message: meet, type: 'meet' })
        .expect(403);
      noWrites();
      expect(meetRepo.upsertAnswer).not.toHaveBeenCalled();
    });

    it('POST meet in a group stores the proposer as yes; a bad payload is 400', async () => {
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, message: meet, type: 'meet' })
        .expect(201);
      expect(meetRepo.upsertAnswer).toHaveBeenCalledWith(500, PLAYER_A, 'yes');
      jest.clearAllMocks();
      await request(app.getHttpServer())
        .post(`/smartrotom/chatapp/messages/${GROUP}`)
        .set(as(PLAYER_A))
        .send({ uuid: PLAYER_A, message: '{"title":"x"}', type: 'meet' })
        .expect(400);
      noWrites();
    });

    describe('PUT answer', () => {
      beforeEach(() => {
        messageRepo.findMessageById.mockResolvedValue({
          id: MSG_GROUP,
          uuid: PLAYER_A,
          type: 'meet',
        });
        meetRepo.findAnswersForMessages.mockResolvedValue([
          { messageId: MSG_GROUP, uuid: PLAYER_A, answer: 'yes' },
          { messageId: MSG_GROUP, uuid: PLAYER_B, answer: 'no' },
        ]);
      });

      it('a member answers (body carries server), gets the answers, only members are told', async () => {
        const res = await request(app.getHttpServer())
          .put(answerUrl)
          .set(as(PLAYER_B))
          .send({
            answer: 'no',
            server: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365',
          })
          .expect(200);
        expect(meetRepo.upsertAnswer).toHaveBeenCalledWith(
          MSG_GROUP,
          PLAYER_B,
          'no',
        );
        expect(res.body).toEqual({
          messageId: MSG_GROUP,
          answers: { yes: [PLAYER_A], no: [PLAYER_B] },
        });
        expect(gateway.emitToUuid).toHaveBeenCalledWith(
          PLAYER_A,
          'chat:message:answered',
          { chatId: GROUP, messageId: MSG_GROUP, answers: res.body.answers },
        );
        expect(onlyMemberEmits(GROUP)).toBe(true);
      });

      it('null clears the answer', async () => {
        await request(app.getHttpServer())
          .put(answerUrl)
          .set(as(PLAYER_B))
          .send({ answer: null })
          .expect(200);
        expect(meetRepo.deleteAnswer).toHaveBeenCalledWith(MSG_GROUP, PLAYER_B);
        expect(meetRepo.upsertAnswer).not.toHaveBeenCalled();
      });

      it('a non-member gets 403 and nothing changes or is emitted', async () => {
        await request(app.getHttpServer())
          .put(answerUrl)
          .set(as(STRANGER))
          .send({ answer: 'yes' })
          .expect(403);
        expect(meetRepo.upsertAnswer).not.toHaveBeenCalled();
        expect(gateway.emitToUuid).not.toHaveBeenCalled();
      });

      it('answering a message that is not a meet is 400', async () => {
        messageRepo.findMessageById.mockResolvedValue({
          id: MSG_GROUP,
          uuid: PLAYER_A,
          type: 'text',
        });
        await request(app.getHttpServer())
          .put(answerUrl)
          .set(as(PLAYER_A))
          .send({ answer: 'yes' })
          .expect(400);
        expect(meetRepo.upsertAnswer).not.toHaveBeenCalled();
      });

      it('an unknown message is 404; a missing or odd answer is 400', async () => {
        await request(app.getHttpServer())
          .put('/smartrotom/chatapp/message/9999/answer')
          .set(as(PLAYER_A))
          .send({ answer: 'yes' })
          .expect(404);
        await request(app.getHttpServer())
          .put(answerUrl)
          .set(as(PLAYER_A))
          .send({})
          .expect(400);
        await request(app.getHttpServer())
          .put(answerUrl)
          .set(as(PLAYER_A))
          .send({ answer: 'maybe' })
          .expect(400);
        expect(meetRepo.upsertAnswer).not.toHaveBeenCalled();
      });
    });
  });
});
