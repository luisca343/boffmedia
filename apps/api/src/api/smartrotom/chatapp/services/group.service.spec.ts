import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { GroupService } from './group.service';
import { BlockService } from './block.service';
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
  CHAT_MEET_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { PresenceService } from '@api/_utils/sockets/presence.service';

const mockChatRepo = {
  findUserChats: jest.fn(),
  findChatById: jest.fn(),
  updateChat: jest.fn(),
};

const mockMemberRepo = {
  findUserInChat: jest.fn(),
  findChatMembers: jest.fn(),
  addChatMember: jest.fn(),
  removeChatMember: jest.fn(),
  findMemberFlags: jest.fn(),
  countAdmins: jest.fn(),
  setRole: jest.fn(),
};

const mockMessageRepo = {
  findChatMessages: jest.fn(),
  findReactionsForMessages: jest.fn(),
  findReadsForMessages: jest.fn(),
  countUnreadMessages: jest.fn(),
  createMessage: jest.fn(),
};

const mockUserRepo = {
  findUserByUuid: jest.fn(),
};

const mockPresence = {
  isOnline: jest.fn(),
  get: jest.fn(),
};

const makeChat = (id: number, type: number, name = 'chat') =>
  ({
    id,
    name,
    type,
    image: null,
    description: '',
    createdAt: new Date(),
    updatedAt: new Date(),
  }) as any;

const makeMember = (
  uuid: string,
  role: 'member' | 'admin' = 'member',
  username = 'Player',
) => ({ uuid, username, role }) as any;

const UUID = 'player-uuid';

describe('GroupService', () => {
  let service: GroupService;

  beforeEach(async () => {
    jest.clearAllMocks();
    // Default: empty messages and members
    mockMessageRepo.findChatMessages.mockResolvedValue([]);
    mockMemberRepo.findChatMembers.mockResolvedValue([]);
    mockMessageRepo.findReactionsForMessages.mockResolvedValue([]);
    mockMessageRepo.findReadsForMessages.mockResolvedValue([]);
    mockMessageRepo.countUnreadMessages.mockResolvedValue(0);
    mockMessageRepo.createMessage.mockResolvedValue({ insertId: 900 });
    mockMemberRepo.findMemberFlags.mockResolvedValue({
      pinned: false,
      muted: false,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GroupService,
        { provide: CHAT_REPOSITORY_TOKEN, useValue: mockChatRepo },
        { provide: CHAT_MEMBER_REPOSITORY_TOKEN, useValue: mockMemberRepo },
        { provide: CHAT_MESSAGE_REPOSITORY_TOKEN, useValue: mockMessageRepo },
        { provide: CHAT_USER_REPOSITORY_TOKEN, useValue: mockUserRepo },
        { provide: PresenceService, useValue: mockPresence },
        {
          provide: CHAT_MEET_REPOSITORY_TOKEN,
          useValue: { findAnswersForMessages: jest.fn().mockResolvedValue([]) },
        },
        { provide: BlockService, useValue: { assertNotBlocked: jest.fn() } },
      ],
    }).compile();

    service = module.get<GroupService>(GroupService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getUserGroups ────────────────────────────────────────────────────────────

  describe('getUserGroups()', () => {
    it('returns groups sorted by last message date (newest first)', async () => {
      const olderDate = new Date('2026-01-01');
      const newerDate = new Date('2026-06-01');

      mockChatRepo.findUserChats.mockResolvedValue([
        makeChat(1, 3, 'Old Group'),
        makeChat(2, 3, 'New Group'),
      ]);

      mockMessageRepo.findChatMessages
        .mockResolvedValueOnce([{ createdAt: olderDate }]) // chat 1
        .mockResolvedValueOnce([{ createdAt: newerDate }]); // chat 2

      const groups = await service.getUserGroups(UUID);

      expect(groups[0].id).toBe(2); // newer first
      expect(groups[1].id).toBe(1);
    });

    it('uses "Mensajes guardados" name and mc-heads avatar for type=1 (saved messages)', async () => {
      mockChatRepo.findUserChats.mockResolvedValue([
        makeChat(1, 1, 'some-name'),
      ]);

      const groups = await service.getUserGroups(UUID);

      expect(groups[0].name).toBe('Mensajes guardados');
      expect(groups[0].image).toContain(UUID);
    });

    it('resolves other user name from chat name for type=2 (private chat)', async () => {
      const otherUUID = 'other-player-uuid';
      const chatName = [UUID, otherUUID].sort().join('_');
      mockChatRepo.findUserChats.mockResolvedValue([makeChat(1, 2, chatName)]);
      mockUserRepo.findUserByUuid.mockResolvedValue({
        username: 'Misty',
        uuid: otherUUID,
      });

      const groups = await service.getUserGroups(UUID);

      expect(groups[0].name).toBe('Misty');
    });
  });

  // ─── getGroupById ─────────────────────────────────────────────────────────────

  describe('getGroupById()', () => {
    it('returns group when user has access', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));

      const group = await service.getGroupById(1, UUID);

      expect(group.id).toBe(1);
    });

    it('throws when group not found', async () => {
      mockChatRepo.findChatById.mockResolvedValue(null);

      await expect(service.getGroupById(99, UUID)).rejects.toThrow(
        'Group not found',
      );
    });

    it('throws when user has no access to private group chat', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3)); // type=3 (group)
      mockMemberRepo.findUserInChat.mockResolvedValue(null); // not a member

      await expect(service.getGroupById(1, UUID)).rejects.toThrow(
        'does not have access',
      );
    });

    it('allows access to public group (type=0) without membership check', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 0, 'global'));
      mockMemberRepo.findUserInChat.mockResolvedValue(null); // not a member but type=0

      const group = await service.getGroupById(1, UUID);

      expect(group.id).toBe(1);
    });

    it('takes unread from the full-history count, not the 50 loaded messages', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));
      mockMessageRepo.findChatMessages.mockResolvedValue([]);
      mockMessageRepo.countUnreadMessages.mockResolvedValue(137);

      const group = await service.getGroupById(1, UUID);

      expect(group.unread).toBe(137);
      expect(mockMessageRepo.countUnreadMessages).toHaveBeenCalledWith(1, UUID);
    });
  });

  // ─── addMemberToGroup ─────────────────────────────────────────────────────────

  describe('enrichMessages()', () => {
    it('adds reactions, status and readBy (other members only) to history rows', async () => {
      mockMemberRepo.findChatMembers.mockResolvedValue([
        makeMember(UUID),
        makeMember('b-uuid'),
        makeMember('c-uuid'),
      ]);
      mockMessageRepo.findReactionsForMessages.mockResolvedValue([
        { messageId: 1, emoji: '🔥', uuid: 'b-uuid' },
      ]);
      mockMessageRepo.findReadsForMessages.mockResolvedValue([
        { messageId: 1, uuid: 'b-uuid' },
        { messageId: 1, uuid: UUID },
      ]);
      mockPresence.isOnline.mockReturnValue(false);

      const [m1, m2] = await service.enrichMessages(
        5,
        [
          { id: 1, uuid: UUID, text: 'a' },
          { id: 2, uuid: 'b-uuid', text: 'b' },
        ],
        UUID,
      );

      expect(m1.reactions).toEqual([{ emoji: '🔥', by: ['b-uuid'] }]);
      expect(m1.readBy).toEqual(['b-uuid']);
      expect(m1.status).toBe('sent');
      expect(m2.reactions).toEqual([]);
      expect(m2.readBy).toEqual([]);
    });

    it('reports read when every other member has read it', async () => {
      mockMemberRepo.findChatMembers.mockResolvedValue([
        makeMember(UUID),
        makeMember('b-uuid'),
      ]);
      mockMessageRepo.findReadsForMessages.mockResolvedValue([
        { messageId: 1, uuid: 'b-uuid' },
      ]);
      const [m] = await service.enrichMessages(
        5,
        [{ id: 1, uuid: UUID }],
        UUID,
      );
      expect(m.status).toBe('read');
      expect(m.readBy).toEqual(['b-uuid']);
    });

    it('getUserGroups carries readBy on the embedded messages', async () => {
      mockChatRepo.findUserChats.mockResolvedValue([makeChat(1, 3)]);
      mockMemberRepo.findChatMembers.mockResolvedValue([
        makeMember(UUID),
        makeMember('b-uuid'),
      ]);
      mockMessageRepo.findChatMessages.mockResolvedValue([
        { id: 9, uuid: UUID, content: 'x', createdAt: new Date() },
      ]);
      mockMessageRepo.findReadsForMessages.mockResolvedValue([
        { messageId: 9, uuid: 'b-uuid' },
      ]);
      const [group] = await service.getUserGroups(UUID);
      expect(group.messages[0].readBy).toEqual(['b-uuid']);
    });
  });

  const lastRow = () => mockMessageRepo.createMessage.mock.calls[0][0];

  describe('addMemberToGroup()', () => {
    it('lets an admin add a member and writes an "added" system row', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin')) // requester
        .mockResolvedValueOnce(null); // new user is not yet member

      const line = await service.addMemberToGroup(1, 'new-uuid', UUID);

      expect(mockMemberRepo.addChatMember).toHaveBeenCalledWith(1, 'new-uuid');
      expect(lastRow()).toMatchObject({
        chatId: 1,
        type: 'system',
        senderUUID: UUID,
      });
      expect(JSON.parse(lastRow().content)).toEqual({
        event: 'added',
        actor: UUID,
        target: 'new-uuid',
      });
      expect(line).toMatchObject({ id: 900, chatId: 1, uuid: UUID });
    });

    it('refuses a non-admin member with 403 and writes nothing', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow(ForbiddenException);
      expect(mockMemberRepo.addChatMember).not.toHaveBeenCalled();
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('throws when group not found', async () => {
      mockChatRepo.findChatById.mockResolvedValue(null);

      await expect(
        service.addMemberToGroup(99, 'new-uuid', UUID),
      ).rejects.toThrow('Group not found');
    });

    it('throws when requester is not in the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(null);

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws when new user is already a member', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin'))
        .mockResolvedValueOnce(makeMember('new-uuid'));

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow('already a member');
    });

    it.each([0, 1, 2])(
      'throws when adding a member to a chat of type %s',
      async (type) => {
        mockChatRepo.findChatById.mockResolvedValue(makeChat(1, type));

        await expect(
          service.addMemberToGroup(1, 'new-uuid', UUID),
        ).rejects.toThrow('fixed membership');
      },
    );
  });

  // ─── removeMemberFromGroup ────────────────────────────────────────────────────

  describe('removeMemberFromGroup()', () => {
    it('lets a plain member leave and writes a "left" row', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));

      await service.removeMemberFromGroup(1, UUID, UUID);

      expect(mockMemberRepo.removeChatMember).toHaveBeenCalledWith(1, UUID);
      expect(JSON.parse(lastRow().content)).toEqual({
        event: 'left',
        actor: UUID,
      });
    });

    it('lets an admin remove another member and writes a "removed" row', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin')) // requester
        .mockResolvedValueOnce(makeMember('other-uuid')); // target

      await service.removeMemberFromGroup(1, 'other-uuid', UUID);

      expect(mockMemberRepo.removeChatMember).toHaveBeenCalledWith(
        1,
        'other-uuid',
      );
      expect(JSON.parse(lastRow().content)).toEqual({
        event: 'removed',
        actor: UUID,
        target: 'other-uuid',
      });
    });

    it('refuses a non-admin removing another member (403, nothing removed)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));

      await expect(
        service.removeMemberFromGroup(1, 'other-uuid', UUID),
      ).rejects.toThrow(ForbiddenException);
      expect(mockMemberRepo.removeChatMember).not.toHaveBeenCalled();
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('refuses the last admin leaving while others remain (409, nothing removed)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(
        makeMember(UUID, 'admin'),
      );
      mockMemberRepo.countAdmins.mockResolvedValue(1);
      mockMemberRepo.findChatMembers.mockResolvedValue([
        makeMember(UUID, 'admin'),
        makeMember('other-uuid'),
      ]);

      const err = await service
        .removeMemberFromGroup(1, UUID, UUID)
        .catch((e) => e);

      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse().userMessage).toBe(
        'Nombra a otro admin antes de salir.',
      );
      expect(mockMemberRepo.removeChatMember).not.toHaveBeenCalled();
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('lets an admin leave when another admin exists', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(
        makeMember(UUID, 'admin'),
      );
      mockMemberRepo.countAdmins.mockResolvedValue(2);

      await service.removeMemberFromGroup(1, UUID, UUID);

      expect(mockMemberRepo.removeChatMember).toHaveBeenCalledWith(1, UUID);
    });

    it('lets the last admin leave when they are alone in the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(
        makeMember(UUID, 'admin'),
      );
      mockMemberRepo.countAdmins.mockResolvedValue(1);
      mockMemberRepo.findChatMembers.mockResolvedValue([
        makeMember(UUID, 'admin'),
      ]);

      await service.removeMemberFromGroup(1, UUID, UUID);

      expect(mockMemberRepo.removeChatMember).toHaveBeenCalledWith(1, UUID);
    });

    it('throws when the requester is no longer a member of the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValueOnce(null);

      await expect(
        service.removeMemberFromGroup(1, UUID, UUID),
      ).rejects.toThrow('not a member');
    });

    it.each([0, 1, 2])(
      'throws when removing from a chat of type %s',
      async (type) => {
        mockChatRepo.findChatById.mockResolvedValue(makeChat(1, type));

        await expect(
          service.removeMemberFromGroup(1, 'other-uuid', UUID),
        ).rejects.toThrow('fixed membership');
      },
    );
  });

  // ─── setMemberRole ────────────────────────────────────────────────────────────

  describe('setMemberRole()', () => {
    it('lets an admin promote a member and writes a "promoted" row', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin'))
        .mockResolvedValueOnce(makeMember('other-uuid'));

      const line = await service.setMemberRole(1, 'other-uuid', 'admin', UUID);

      expect(mockMemberRepo.setRole).toHaveBeenCalledWith(
        1,
        'other-uuid',
        'admin',
      );
      expect(JSON.parse(lastRow().content)).toEqual({
        event: 'promoted',
        actor: UUID,
        target: 'other-uuid',
      });
      expect(line).not.toBeNull();
    });

    it('refuses a non-admin with 403 and changes nothing', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));

      await expect(
        service.setMemberRole(1, 'other-uuid', 'admin', UUID),
      ).rejects.toThrow(ForbiddenException);
      expect(mockMemberRepo.setRole).not.toHaveBeenCalled();
    });

    it('refuses demoting the last admin (409)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin'))
        .mockResolvedValueOnce(makeMember(UUID, 'admin'));
      mockMemberRepo.countAdmins.mockResolvedValue(1);

      await expect(
        service.setMemberRole(1, UUID, 'member', UUID),
      ).rejects.toThrow(ConflictException);
      expect(mockMemberRepo.setRole).not.toHaveBeenCalled();
    });

    it('lets an admin step down when another admin exists', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin'))
        .mockResolvedValueOnce(makeMember(UUID, 'admin'));
      mockMemberRepo.countAdmins.mockResolvedValue(2);

      await service.setMemberRole(1, UUID, 'member', UUID);

      expect(mockMemberRepo.setRole).toHaveBeenCalledWith(1, UUID, 'member');
      expect(JSON.parse(lastRow().content).event).toBe('demoted');
    });

    it('does nothing and writes no row when the role is already set', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin'))
        .mockResolvedValueOnce(makeMember('other-uuid', 'admin'));

      await expect(
        service.setMemberRole(1, 'other-uuid', 'admin', UUID),
      ).resolves.toBeNull();
      expect(mockMemberRepo.setRole).not.toHaveBeenCalled();
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('404s a target who is not in the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID, 'admin'))
        .mockResolvedValueOnce(null);

      await expect(
        service.setMemberRole(1, 'ghost', 'admin', UUID),
      ).rejects.toThrow('not a member');
    });

    it.each([0, 1, 2])('refuses a chat of type %s', async (type) => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, type));

      await expect(
        service.setMemberRole(1, 'other-uuid', 'admin', UUID),
      ).rejects.toThrow('fixed membership');
    });
  });

  // ─── renameGroup ──────────────────────────────────────────────────────────────

  describe('renameGroup()', () => {
    it('lets an admin rename, trims the name and writes a "renamed" row', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(
        makeMember(UUID, 'admin'),
      );

      await service.renameGroup(1, '  Equipo VGC  ', UUID);

      expect(mockChatRepo.updateChat).toHaveBeenCalledWith(1, {
        name: 'Equipo VGC',
      });
      expect(JSON.parse(lastRow().content)).toEqual({
        event: 'renamed',
        actor: UUID,
        name: 'Equipo VGC',
      });
    });

    it('refuses a non-admin with 403 and changes nothing', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));

      await expect(service.renameGroup(1, 'Nuevo', UUID)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockChatRepo.updateChat).not.toHaveBeenCalled();
      expect(mockMessageRepo.createMessage).not.toHaveBeenCalled();
    });

    it('refuses a non-member with 403', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(null);

      await expect(service.renameGroup(1, 'Nuevo', UUID)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects an empty or 61-character name with 400', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(
        makeMember(UUID, 'admin'),
      );

      await expect(service.renameGroup(1, '   ', UUID)).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        service.renameGroup(1, 'x'.repeat(61), UUID),
      ).rejects.toThrow(BadRequestException);
      expect(mockChatRepo.updateChat).not.toHaveBeenCalled();
    });

    it.each([0, 1, 2])('refuses a chat of type %s', async (type) => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, type));

      await expect(service.renameGroup(1, 'Nuevo', UUID)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockChatRepo.updateChat).not.toHaveBeenCalled();
    });

    it('404s a missing group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(null);

      await expect(service.renameGroup(9, 'Nuevo', UUID)).rejects.toThrow(
        'Group not found',
      );
    });
  });
});
