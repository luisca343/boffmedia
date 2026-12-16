import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GroupService } from './group.service';
import { BlockService } from './block.service';
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { PresenceService } from '@api/_utils/sockets/presence.service';

const mockChatRepo = {
  findUserChats: jest.fn(),
  findChatById: jest.fn(),
};

const mockMemberRepo = {
  findUserInChat: jest.fn(),
  findChatMembers: jest.fn(),
  addChatMember: jest.fn(),
  removeChatMember: jest.fn(),
  findMemberFlags: jest.fn(),
};

const mockMessageRepo = {
  findChatMessages: jest.fn(),
  findReactionsForMessages: jest.fn(),
  findReadsForMessages: jest.fn(),
  countUnreadMessages: jest.fn(),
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

const makeMember = (uuid: string, username = 'Player') =>
  ({ uuid, username }) as any;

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

  describe('addMemberToGroup()', () => {
    it('adds member when requester is in the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID)) // requester is member
        .mockResolvedValueOnce(null); // new user is not yet member
      mockMemberRepo.addChatMember.mockResolvedValue(undefined);

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).resolves.toBeUndefined();
      expect(mockMemberRepo.addChatMember).toHaveBeenCalledWith(1, 'new-uuid');
    });

    it('throws when group not found', async () => {
      mockChatRepo.findChatById.mockResolvedValue(null);

      await expect(
        service.addMemberToGroup(99, 'new-uuid', UUID),
      ).rejects.toThrow('Group not found');
    });

    it('throws when requester is not in the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValue(null); // requester not a member

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow('does not have permission');
    });

    it('throws when new user is already a member', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat
        .mockResolvedValueOnce(makeMember(UUID)) // requester is member
        .mockResolvedValueOnce(makeMember('new-uuid')); // new user already member

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow('already a member');
    });

    it('throws when adding member to public chat (type=0)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 0)); // public chat

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow('fixed membership');
    });

    it('throws when adding member to saved messages (type=1)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 1)); // saved messages

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow('fixed membership');
    });

    it('throws when adding member to direct message (type=2)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 2)); // DM

      await expect(
        service.addMemberToGroup(1, 'new-uuid', UUID),
      ).rejects.toThrow('fixed membership');
    });
  });

  // ─── removeMemberFromGroup ────────────────────────────────────────────────────

  describe('removeMemberFromGroup()', () => {
    it('allows user to remove themselves from group chat', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3)); // group
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID));
      mockMemberRepo.removeChatMember.mockResolvedValue(undefined);

      await expect(
        service.removeMemberFromGroup(1, UUID, UUID),
      ).resolves.toBeUndefined();
      expect(mockMemberRepo.removeChatMember).toHaveBeenCalledWith(1, UUID);
    });

    it('throws when the requester is no longer a member of the group', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));
      mockMemberRepo.findUserInChat.mockResolvedValueOnce(null);

      await expect(
        service.removeMemberFromGroup(1, UUID, UUID),
      ).rejects.toThrow('not a member');
    });

    it('refuses to remove another member from a group (403, nothing removed)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 3));

      await expect(
        service.removeMemberFromGroup(1, 'other-uuid', UUID),
      ).rejects.toThrow(ForbiddenException);
      expect(mockMemberRepo.removeChatMember).not.toHaveBeenCalled();
    });

    it('throws when removing another user from public chat (type=0)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 0)); // public

      await expect(
        service.removeMemberFromGroup(1, 'other-uuid', UUID),
      ).rejects.toThrow('fixed membership');
    });

    it('throws when removing another user from saved messages (type=1)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 1)); // saved messages

      await expect(
        service.removeMemberFromGroup(1, 'other-uuid', UUID),
      ).rejects.toThrow('fixed membership');
    });

    it('throws when removing another user from direct message (type=2)', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 2)); // DM

      await expect(
        service.removeMemberFromGroup(1, 'other-uuid', UUID),
      ).rejects.toThrow('fixed membership');
    });

    it('throws when user tries to remove themselves from non-group chat', async () => {
      mockChatRepo.findChatById.mockResolvedValue(makeChat(1, 2)); // DM
      mockMemberRepo.findUserInChat.mockResolvedValue(makeMember(UUID)); // exists

      await expect(
        service.removeMemberFromGroup(1, UUID, UUID),
      ).rejects.toThrow('fixed membership');
    });
  });
});
