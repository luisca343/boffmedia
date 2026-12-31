import { env } from '@/config/env';
import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { MessageService } from './message.service';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_MEET_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';

jest.mock('fs', () => ({
  promises: {
    mkdir: jest.fn().mockResolvedValue(undefined),
    writeFile: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockChatRepo = {
  findChatById: jest.fn(),
};

const mockMessageRepo = {
  findChatMessagesAscending: jest.fn(),
  createMessage: jest.fn(),
  findMessageById: jest.fn(),
  updateMessage: jest.fn(),
  deleteMessage: jest.fn(),
  markMessageAsRead: jest.fn(),
  markMessagesAsRead: jest.fn(),
  findUnreadMessageIds: jest.fn(),
  findMessageChatId: jest.fn(),
};

const mockMeetRepo = {
  upsertAnswer: jest.fn(),
  deleteAnswer: jest.fn(),
  findAnswersForMessages: jest.fn(),
};

const mockWingull = { getTeam: jest.fn(), getPC: jest.fn() };

const mockLogger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };

const makeDbMsg = (id: number, uuid = 'player-uuid', content = 'hello') =>
  ({
    id,
    content,
    uuid,
    type: 'text',
    createdAt: new Date('2026-01-01'),
  }) as any;

describe('MessageService', () => {
  let service: MessageService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessageService,
        { provide: Logger, useValue: mockLogger },
        { provide: CHAT_REPOSITORY_TOKEN, useValue: mockChatRepo },
        { provide: CHAT_MESSAGE_REPOSITORY_TOKEN, useValue: mockMessageRepo },
        { provide: CHAT_MEET_REPOSITORY_TOKEN, useValue: mockMeetRepo },
        { provide: WingullFacadeService, useValue: mockWingull },
      ],
    }).compile();

    service = module.get<MessageService>(MessageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getMessages ──────────────────────────────────────────────────────────────

  describe('getMessages()', () => {
    it('maps db messages to RotomMessage shape', async () => {
      mockMessageRepo.findChatMessagesAscending.mockResolvedValue([
        makeDbMsg(1, 'uuid-A', 'Hello world'),
      ]);

      const result = await service.getMessages(1);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 1,
        text: 'Hello world',
        uuid: 'uuid-A',
      });
    });
  });

  // ─── meet (Quedada) ───────────────────────────────────────────────────────────

  describe('meet messages', () => {
    const meet = {
      title: '  Raid de Mewtwo ',
      startsAt: '2026-12-20T18:30:00.000Z',
      place: { name: 'Spawn', x: 10, y: 64.5, z: -3, dimension: 'overworld' },
    };
    const post = (content: unknown) =>
      service.createMessage(1, {
        message:
          typeof content === 'string' ? content : JSON.stringify(content),
        uuid: 'proposer',
        type: 'meet',
      });

    beforeEach(() => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 77 });
    });

    it('stores the trimmed payload without unknown keys and the proposer as yes', async () => {
      const result = await post({
        ...meet,
        extra: 'x',
        place: { ...meet.place, w: 1 },
      });

      expect(
        JSON.parse(mockMessageRepo.createMessage.mock.calls[0][0].content),
      ).toEqual({ ...meet, title: 'Raid de Mewtwo' });
      expect(mockMeetRepo.upsertAnswer).toHaveBeenCalledWith(
        77,
        'proposer',
        'yes',
      );
      expect(result.message.answers).toEqual({ yes: ['proposer'], no: [] });
    });

    it.each([
      ['not JSON', 'hola'],
      ['an array', []],
      ['no place', { title: 't', startsAt: meet.startsAt }],
      ['empty title', { ...meet, title: '   ' }],
      ['title over 80', { ...meet, title: 'x'.repeat(81) }],
      ['bad date', { ...meet, startsAt: 'mañana' }],
      ['non-ISO date', { ...meet, startsAt: '12/20/2026' }],
      ['string coordinate', { ...meet, place: { ...meet.place, x: '10' } }],
      [
        'missing dimension',
        { ...meet, place: { ...meet.place, dimension: undefined } },
      ],
    ])('refuses %s with 400 and writes nothing', async (_n, content) => {
      await expect(post(content)).rejects.toBeInstanceOf(BadRequestException);
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
      expect(mockMeetRepo.upsertAnswer).not.toHaveBeenCalled();
    });
  });

  describe('setMeetAnswer()', () => {
    it('upserts yes/no and returns everyone folded', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue({
        id: 5,
        type: 'meet',
      });
      mockMeetRepo.findAnswersForMessages.mockResolvedValue([
        { messageId: 5, uuid: 'a', answer: 'yes' },
        { messageId: 5, uuid: 'b', answer: 'no' },
      ]);

      const answers = await service.setMeetAnswer(5, 'b', 'no');

      expect(mockMeetRepo.upsertAnswer).toHaveBeenCalledWith(5, 'b', 'no');
      expect(answers).toEqual({ yes: ['a'], no: ['b'] });
    });

    it('null deletes the answer', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue({
        id: 5,
        type: 'meet',
      });
      mockMeetRepo.findAnswersForMessages.mockResolvedValue([]);

      await service.setMeetAnswer(5, 'b', null);

      expect(mockMeetRepo.deleteAnswer).toHaveBeenCalledWith(5, 'b');
      expect(mockMeetRepo.upsertAnswer).not.toHaveBeenCalled();
    });

    it('400 on a message that is not a meet, 404 when missing', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue({
        id: 5,
        type: 'text',
      });
      await expect(service.setMeetAnswer(5, 'b', 'yes')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      mockMessageRepo.findMessageById.mockResolvedValue(null);
      await expect(service.setMeetAnswer(5, 'b', 'yes')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(mockMeetRepo.upsertAnswer).not.toHaveBeenCalled();
    });
  });

  // ─── createMessage ────────────────────────────────────────────────────────────

  describe('createMessage()', () => {
    it('creates a text message in an existing chat', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 42 });

      const result = await service.createMessage(1, {
        message: 'Hello!',
        uuid: 'player-uuid',
        type: 'text',
      });

      expect(result.messageId).toBe(42);
      expect(result.message.text).toBe('Hello!');
      expect(result.message.type).toBe('text');
      expect(mockMessageRepo.createMessage).toHaveBeenCalledWith(
        expect.objectContaining({ chatId: 1, content: 'Hello!', type: 'text' }),
      );
    });

    it('throws when chat does not exist', async () => {
      mockChatRepo.findChatById.mockResolvedValue(null);

      await expect(
        service.createMessage(99, {
          message: 'Hi',
          uuid: 'uuid',
          type: 'text',
        }),
      ).rejects.toThrow('Chat not found');
    });

    it('handles image type by parsing and saving base64 to disk', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { promises: fsMock } = require('fs');
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 10 });

      const imagePayload = JSON.stringify({
        screenshot: {
          id: 'shot-1',
          image: 'data:image/png;base64,iVBORw0KGgo=',
        },
      });

      await service.createMessage(1, {
        message: imagePayload,
        uuid: 'player-uuid',
        type: 'image',
      });

      expect(fsMock.writeFile).toHaveBeenCalled();
    });

    it('stores URL directly when screenshot.image is already a URL (not base64)', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 10 });

      const imagePayload = JSON.stringify({
        screenshot: {
          id: 'shot-1',
          image: '/uploads/existing.png',
        },
      });

      const result = await service.createMessage(1, {
        message: imagePayload,
        uuid: 'player-uuid',
        type: 'image',
      });

      const storedContent = JSON.parse(result.message.text);
      expect(storedContent.imageUrl).toBe('/uploads/existing.png');
    });
  });

  // ─── reply ────────────────────────────────────────────────────────────────────

  describe('createMessage() with replyToId', () => {
    const quote = {
      id: 7,
      senderUuid: 'uuid-A',
      type: 'text',
      excerpt: 'the original',
    };

    it('stores the pointer and returns the server-joined quote', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.findMessageChatId.mockResolvedValue(1);
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 42 });
      mockMessageRepo.findMessageById.mockResolvedValue({
        ...makeDbMsg(42),
        replyTo: quote,
      });

      const result = await service.createMessage(1, {
        message: 'agreed',
        uuid: 'player-uuid',
        type: 'text',
        replyToId: 7,
      });

      expect(mockMessageRepo.createMessage).toHaveBeenCalledWith(
        expect.objectContaining({ chatId: 1, replyToId: 7 }),
      );
      expect(result.message.replyTo).toEqual(quote);
      expect(result.message.editedAt).toBeNull();
    });

    it('answers 400 when the original belongs to another chat', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.findMessageChatId.mockResolvedValue(2);

      await expect(
        service.createMessage(1, {
          message: 'x',
          uuid: 'player-uuid',
          type: 'text',
          replyToId: 7,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('answers the same 400 when the original does not exist', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.findMessageChatId.mockResolvedValue(null);

      await expect(
        service.createMessage(1, {
          message: 'x',
          uuid: 'player-uuid',
          type: 'text',
          replyToId: 7,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('a plain message has no replyTo and skips the extra read', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 43 });

      const result = await service.createMessage(1, {
        message: 'hi',
        uuid: 'player-uuid',
        type: 'text',
      });

      expect(result.message.replyTo).toBeNull();
      expect(mockMessageRepo.findMessageById).not.toHaveBeenCalled();
      expect(mockMessageRepo.createMessage).toHaveBeenCalledWith(
        expect.objectContaining({ replyToId: null }),
      );
    });

    it('carries a deleted original through as {id, deleted:true}', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.findMessageChatId.mockResolvedValue(1);
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 44 });
      mockMessageRepo.findMessageById.mockResolvedValue({
        ...makeDbMsg(44),
        replyTo: { id: 7, deleted: true },
      });

      const result = await service.createMessage(1, {
        message: 'x',
        uuid: 'player-uuid',
        type: 'text',
        replyToId: 7,
      });

      expect(result.message.replyTo).toEqual({ id: 7, deleted: true });
    });
  });

  describe('getMessages() reply and edit fields', () => {
    it('carries replyTo and editedAt on every row of the page', async () => {
      const editedAt = new Date('2026-01-02');
      mockMessageRepo.findChatMessagesAscending.mockResolvedValue([
        {
          ...makeDbMsg(1),
          editedAt,
          replyTo: { id: 7, deleted: true },
        },
        makeDbMsg(2),
      ]);

      const result = await service.getMessages(1);

      expect(result[0].editedAt).toEqual(editedAt);
      expect(result[0].replyTo).toEqual({ id: 7, deleted: true });
      expect(result[1].editedAt).toBeNull();
      expect(result[1].replyTo).toBeNull();
    });
  });

  // ─── updateMessage ────────────────────────────────────────────────────────────

  describe('updateMessage()', () => {
    it('updates message content when sender matches', async () => {
      const msg = makeDbMsg(1, 'player-uuid');
      mockMessageRepo.findMessageById
        .mockResolvedValueOnce(msg)
        .mockResolvedValueOnce({ ...msg, content: 'Updated' });
      mockMessageRepo.updateMessage.mockResolvedValue(undefined);

      const result = await service.updateMessage(1, 'Updated', 'player-uuid');

      expect(result.text).toBe('Updated');
    });

    it('returns the edited_at the repository wrote', async () => {
      const editedAt = new Date('2026-02-02');
      const msg = makeDbMsg(1, 'player-uuid');
      mockMessageRepo.findMessageById
        .mockResolvedValueOnce(msg)
        .mockResolvedValueOnce({ ...msg, content: 'Updated', editedAt });

      const result = await service.updateMessage(1, 'Updated', 'player-uuid');

      expect(mockMessageRepo.updateMessage).toHaveBeenCalledWith(1, 'Updated');
      expect(result.editedAt).toEqual(editedAt);
    });

    it('refuses a non-author with the existing 403 code and writes nothing', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue(
        makeDbMsg(1, 'owner-uuid'),
      );

      const err = await service
        .updateMessage(1, 'Hack', 'other-uuid')
        .catch((e) => e);

      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.getResponse().code).toBe(
        ApiErrorCode.CHAT_MESSAGE_NOT_EDITABLE,
      );
      expect(mockMessageRepo.updateMessage).not.toHaveBeenCalled();
    });

    it.each(['image', 'sticker', 'call', 'system', 'waypoint'])(
      'refuses to edit a %s message with 400 and writes nothing',
      async (type) => {
        mockMessageRepo.findMessageById.mockResolvedValue({
          ...makeDbMsg(1, 'player-uuid'),
          type,
        });

        await expect(
          service.updateMessage(1, 'x', 'player-uuid'),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(mockMessageRepo.updateMessage).not.toHaveBeenCalled();
      },
    );

    it('throws when message not found', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue(null);

      await expect(service.updateMessage(99, 'X', 'uuid')).rejects.toThrow(
        'Message not found',
      );
    });

    it('throws when sender does not own the message', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue(
        makeDbMsg(1, 'owner-uuid'),
      );

      await expect(
        service.updateMessage(1, 'Hack', 'other-uuid'),
      ).rejects.toThrow('does not have permission');
    });
  });

  // ─── deleteMessage ────────────────────────────────────────────────────────────

  describe('deleteMessage()', () => {
    it('deletes message when sender matches', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue(
        makeDbMsg(1, 'player-uuid'),
      );
      mockMessageRepo.findMessageChatId.mockResolvedValue(7);
      mockMessageRepo.deleteMessage.mockResolvedValue(undefined);

      await expect(service.deleteMessage(1, 'player-uuid')).resolves.toBe(7);
      expect(mockMessageRepo.deleteMessage).toHaveBeenCalledWith(1);
    });

    it('throws when sender does not own the message', async () => {
      mockMessageRepo.findMessageById.mockResolvedValue(
        makeDbMsg(1, 'owner-uuid'),
      );

      await expect(service.deleteMessage(1, 'other-uuid')).rejects.toThrow(
        'does not have permission',
      );
    });
  });

  // ─── markChatAsRead ───────────────────────────────────────────────────────────

  describe('markChatAsRead()', () => {
    it('persists every unread message and returns the ids it flipped', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 7 });
      mockMessageRepo.findUnreadMessageIds.mockResolvedValue([11, 12, 13]);
      mockMessageRepo.markMessagesAsRead.mockResolvedValue(undefined);

      await expect(service.markChatAsRead(7, 'player-uuid')).resolves.toEqual([
        11, 12, 13,
      ]);
      expect(mockMessageRepo.markMessagesAsRead).toHaveBeenCalledWith(
        [11, 12, 13],
        'player-uuid',
      );
    });

    it('is a no-op when nothing is unread', async () => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 7 });
      mockMessageRepo.findUnreadMessageIds.mockResolvedValue([]);

      await expect(service.markChatAsRead(7, 'player-uuid')).resolves.toEqual(
        [],
      );
      expect(mockMessageRepo.markMessagesAsRead).toHaveBeenCalledWith(
        [],
        'player-uuid',
      );
    });

    it('throws when the chat does not exist', async () => {
      mockChatRepo.findChatById.mockResolvedValue(null);

      await expect(service.markChatAsRead(404, 'player-uuid')).rejects.toThrow(
        'not found',
      );
      expect(mockMessageRepo.markMessagesAsRead).not.toHaveBeenCalled();
    });
  });

  // ─── poke ficha ───────────────────────────────────────────────────────────────

  describe('createMessage() poke', () => {
    const mon = {
      dex: 25,
      species: 'Pikachu',
      form: '',
      palette: 'none',
      name: 'Rayo',
      level: 50,
      nature: 'Timid',
      ability: 'Static',
      item: 'item.minecraft.air',
      moves: ['A', 'B', 'C', 'D', 'E'],
      ivs: [1, 1, 1, 1, 1, 1],
      evs: [0, 0, 0, 0, 0, 0],
      stats: [1, 1, 1, 1, 1, 1],
    };
    const send = (body: unknown, uuid = 'actor-uuid') =>
      service.createMessage(1, {
        message: JSON.stringify(body),
        uuid,
        type: 'poke',
      });

    beforeEach(() => {
      mockChatRepo.findChatById.mockResolvedValue({ id: 1 });
      mockMessageRepo.createMessage.mockResolvedValue({ insertId: 9 });
      mockWingull.getTeam.mockResolvedValue([mon, null]);
      mockWingull.getPC.mockResolvedValue([
        { pokemon: { ...mon, name: 'Caja' }, box: 2, index: 5 },
      ]);
    });

    it('stores the snapshot read from the team, ignoring forged fields', async () => {
      const { message } = await send({
        source: 'team',
        slot: 0,
        species: 'Mewtwo',
        level: 100,
        snapshot: { species: 'Mew' },
        ownerUuid: 'someone-else',
      });
      const stored = JSON.parse(
        mockMessageRepo.createMessage.mock.calls[0][0].content,
      );
      expect(stored).toEqual({
        dex: 25,
        species: 'Pikachu',
        form: '',
        palette: 'none',
        name: 'Rayo',
        level: 50,
        nature: 'Timid',
        ability: 'Static',
        item: 'item.minecraft.air',
        moves: ['A', 'B', 'C', 'D'],
        ownerUuid: 'actor-uuid',
      });
      expect(message.text).toBe(
        mockMessageRepo.createMessage.mock.calls[0][0].content,
      );
    });

    it('checks mobile rights before reading a PC slot, independently of the team', async () => {
      const mode = env.WINGULL_REWARDS;
      try {
        Object.assign(env, { WINGULL_REWARDS: 'on' });
        await expect(
          send({ source: 'pc', slot: 5, box: 2 }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(mockWingull.getPC).not.toHaveBeenCalled();
        await send({ source: 'team', slot: 0 });
        expect(mockWingull.getTeam).toHaveBeenCalledWith('actor-uuid');
      } finally {
        Object.assign(env, { WINGULL_REWARDS: mode });
      }
    });

    it('reads the PC by box and index', async () => {
      await send({ source: 'pc', slot: 5, box: 2 });
      const stored = JSON.parse(
        mockMessageRepo.createMessage.mock.calls[0][0].content,
      );
      expect(stored.name).toBe('Caja');
    });

    it('calls only getTeam/getPC with the actor uuid', async () => {
      await send({ source: 'team', slot: 0, uuid: 'victim-uuid' });
      expect(mockWingull.getTeam).toHaveBeenCalledWith('actor-uuid');
      expect(mockWingull.getTeam).toHaveBeenCalledTimes(1);
      expect(mockWingull.getPC).not.toHaveBeenCalled();
    });

    it.each([
      [{ source: 'team', slot: 1 }],
      [{ source: 'team', slot: 6 }],
      [{ source: 'pc', slot: 4, box: 2 }],
    ])('answers 404 for a missing or empty slot %j', async (body) => {
      await expect(send(body)).rejects.toBeInstanceOf(NotFoundException);
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it.each([
      [{ source: 'pc', slot: 1 }],
      [{ source: 'team' }],
      [{ source: 'team', slot: -1 }],
      [{ source: 'team', slot: 1.5 }],
      [{ source: 'box', slot: 0 }],
      [[]],
    ])('answers 400 for a bad body %j', async (body) => {
      await expect(send(body)).rejects.toBeInstanceOf(BadRequestException);
      expect(mockWingull.getTeam).not.toHaveBeenCalled();
      expect(mockWingull.getPC).not.toHaveBeenCalled();
    });

    it('answers 400 for non-JSON content', async () => {
      await expect(
        service.createMessage(1, { message: 'x', uuid: 'a', type: 'poke' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('maps a Wingull failure to 503 with a Spanish message', async () => {
      mockWingull.getTeam.mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(send({ source: 'team', slot: 0 })).rejects.toMatchObject({
        status: 503,
        response: { userMessage: expect.any(String) },
      });
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });
  });
});
