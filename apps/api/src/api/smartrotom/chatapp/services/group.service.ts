import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
  CHAT_MEET_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { IChatRepository } from '../repositories/interfaces/chat.repository.interface';
import { IMemberRepository } from '../repositories/interfaces/chat-member.repository.interface';
import { IMessageRepository } from '../repositories/interfaces/chat-message.repository.interface';
import { IUserRepository } from '../repositories/interfaces/chat-user.repository.interface';
import { IMeetRepository } from '../repositories/interfaces/chat-meet.repository.interface';
import { MeetAnswers } from '../entities/chat.entity';
import { Group } from '../entities/group.entity';
import { BlockService } from './block.service';
import { ChatMemberRole, RotomChat } from '@/_db/schema/SmartRotomChat';
import {
  PresenceService,
  PresenceStatus,
} from '@api/_utils/sockets/presence.service';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ASSET, minecraftAvatarUrl } from '@boffmedia/asset-paths';

/** What a group's system row says, stored as JSON in the row's content. */
export interface SystemLineContent {
  event: 'renamed' | 'added' | 'removed' | 'left' | 'promoted' | 'demoted';
  actor: string;
  target?: string;
  name?: string;
}

/** A system row just written, ready for the facade to emit as chat:message. */
export interface SystemLine {
  id: number;
  chatId: number;
  content: string;
  createdAt: Date;
  uuid: string;
}

@Injectable()
export class GroupService {
  constructor(
    @Inject(CHAT_REPOSITORY_TOKEN)
    private readonly chatRepository: IChatRepository,
    @Inject(CHAT_MEMBER_REPOSITORY_TOKEN)
    private readonly chatMemberRepository: IMemberRepository,
    @Inject(CHAT_MESSAGE_REPOSITORY_TOKEN)
    private readonly chatMessageRepository: IMessageRepository,
    @Inject(CHAT_USER_REPOSITORY_TOKEN)
    private readonly chatUserRepository: IUserRepository,
    private readonly presence: PresenceService,
    private readonly blockService: BlockService,
    @Inject(CHAT_MEET_REPOSITORY_TOKEN)
    private readonly meetRepository: IMeetRepository,
  ) {}

  async getUserGroups(uuid: string): Promise<Group[]> {
    const userChats = await this.chatRepository.findUserChats(uuid);

    const groups = await Promise.all(
      userChats.map(async (chat) => {
        return this.buildGroupFromChat(chat, uuid);
      }),
    );

    // Sort by last message date
    groups.sort((a, b) => {
      const aDate = a.messages[0]?.createdAt || new Date(0);
      const bDate = b.messages[0]?.createdAt || new Date(0);
      return bDate.getTime() - aDate.getTime();
    });

    return groups;
  }

  async getGroupById(
    groupId: number,
    requestingUserUuid: string,
  ): Promise<Group> {
    const chat = await this.chatRepository.findChatById(groupId);
    if (!chat) {
      throw new NotFoundException({
        message: 'Group not found',
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'No se encontró el chat.',
      });
    }

    const userInChat = await this.chatMemberRepository.findUserInChat(
      groupId,
      requestingUserUuid,
    );
    if (!userInChat && chat.type !== 0) {
      // Type 0 = public chats
      throw new ForbiddenException({
        message: 'User does not have access to this group',
        code: ApiErrorCode.CHAT_GROUP_NO_ACCESS,
        userMessage: 'No tienes acceso a este grupo.',
      });
    }

    return this.buildGroupFromChat(chat, requestingUserUuid);
  }

  /**
   * Adds a member (admins only). Returns the system line the caller emits.
   */
  async addMemberToGroup(
    groupId: number,
    uuid: string,
    requestingUserUuid: string,
  ): Promise<SystemLine> {
    const chat = await this.findChatOr404(groupId);

    this.assertMembershipIsMutable(chat);
    await this.assertRequesterIsAdmin(groupId, requestingUserUuid);

    // Check if user is already a member
    const existingMember = await this.chatMemberRepository.findUserInChat(
      groupId,
      uuid,
    );
    if (existingMember) {
      throw new ConflictException({
        message: 'User is already a member of this group',
        code: ApiErrorCode.CHAT_GROUP_NO_ACCESS,
        userMessage: 'Esta persona ya está en el grupo.',
      });
    }

    // Whoever adds must not be blocked either way with the person added.
    await this.blockService.assertNotBlocked(requestingUserUuid, [uuid]);

    await this.chatMemberRepository.addChatMember(groupId, uuid);
    return this.writeSystemLine(groupId, requestingUserUuid, {
      event: 'added',
      actor: requestingUserUuid,
      target: uuid,
    });
  }

  /**
   * Leaving (uuid is the requester, any member) or removing someone else
   * (admins only). The last admin cannot leave while others remain.
   */
  async removeMemberFromGroup(
    groupId: number,
    uuid: string,
    requestingUserUuid: string,
  ): Promise<SystemLine> {
    const chat = await this.findChatOr404(groupId);

    // Both leaving and removing someone else are membership changes, so the
    // same rule covers them: only a group has a roster to change at all.
    this.assertMembershipIsMutable(chat);
    const leaving = uuid === requestingUserUuid;
    if (!leaving) {
      await this.assertRequesterIsAdmin(groupId, requestingUserUuid);
    }

    const existingMember = await this.chatMemberRepository.findUserInChat(
      groupId,
      uuid,
    );
    if (!existingMember) {
      throw new NotFoundException({
        message: 'User is not a member of this group',
        code: ApiErrorCode.CHAT_NOT_MEMBER,
        userMessage: 'Esta persona no está en el grupo.',
      });
    }

    // A group never loses its last admin while other people remain in it.
    if (existingMember.role === 'admin') {
      await this.assertNotLastAdmin(groupId, 'leave');
    }

    await this.chatMemberRepository.removeChatMember(groupId, uuid);
    return this.writeSystemLine(
      groupId,
      requestingUserUuid,
      leaving
        ? { event: 'left', actor: requestingUserUuid }
        : { event: 'removed', actor: requestingUserUuid, target: uuid },
    );
  }

  /**
   * Promote or demote a member (admins only). Returns null when the member
   * already has that role (nothing changed, no line).
   */
  async setMemberRole(
    groupId: number,
    uuid: string,
    role: ChatMemberRole,
    requestingUserUuid: string,
  ): Promise<SystemLine | null> {
    const chat = await this.findChatOr404(groupId);
    this.assertMembershipIsMutable(chat);
    await this.assertRequesterIsAdmin(groupId, requestingUserUuid);

    const target = await this.chatMemberRepository.findUserInChat(
      groupId,
      uuid,
    );
    if (!target) {
      throw new NotFoundException({
        message: 'User is not a member of this group',
        code: ApiErrorCode.CHAT_NOT_MEMBER,
        userMessage: 'Esta persona no está en el grupo.',
      });
    }
    if (target.role === role) return null;

    if (role === 'member') {
      await this.assertNotLastAdmin(groupId, 'demote');
    }

    await this.chatMemberRepository.setRole(groupId, uuid, role);
    return this.writeSystemLine(groupId, requestingUserUuid, {
      event: role === 'admin' ? 'promoted' : 'demoted',
      actor: requestingUserUuid,
      target: uuid,
    });
  }

  /** Renames a group (admins only). */
  async renameGroup(
    groupId: number,
    name: string,
    requestingUserUuid: string,
  ): Promise<SystemLine> {
    const chat = await this.findChatOr404(groupId);
    if (chat.type !== 3) {
      throw new ForbiddenException({
        message: `Chat type ${chat.type} cannot be renamed`,
        code: ApiErrorCode.CHAT_MEMBERSHIP_FIXED,
        userMessage: 'Solo los grupos se pueden renombrar.',
      });
    }
    await this.assertRequesterIsAdmin(groupId, requestingUserUuid);

    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 60) {
      throw new BadRequestException('Group name must be 1 to 60 characters');
    }

    await this.chatRepository.updateChat(groupId, { name: trimmed });
    return this.writeSystemLine(groupId, requestingUserUuid, {
      event: 'renamed',
      actor: requestingUserUuid,
      name: trimmed,
    });
  }

  private async findChatOr404(groupId: number): Promise<RotomChat> {
    const chat = await this.chatRepository.findChatById(groupId);
    if (!chat) {
      throw new NotFoundException({
        message: 'Group not found',
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'No se encontró el chat.',
      });
    }
    return chat;
  }

  /**
   * A system row: sender = the actor, content = JSON {event, actor, target?,
   * name?}. Written by the server only (clients cannot post type 'system').
   */
  private async writeSystemLine(
    chatId: number,
    actor: string,
    content: SystemLineContent,
  ): Promise<SystemLine> {
    const json = JSON.stringify(content);
    const { insertId } = await this.chatMessageRepository.createMessage({
      chatId,
      content: json,
      senderUUID: actor,
      type: 'system',
    });
    return {
      id: insertId,
      chatId,
      content: json,
      createdAt: new Date(),
      uuid: actor,
    };
  }

  /**
   * 409 when the member about to stop being admin (leaving, or demoted) is the
   * only admin and, for leaving, someone else would remain. A demotion of the
   * last admin is always refused.
   */
  private async assertNotLastAdmin(
    groupId: number,
    action: 'leave' | 'demote',
  ): Promise<void> {
    const admins = await this.chatMemberRepository.countAdmins(groupId);
    if (admins > 1) return;
    if (action === 'leave') {
      const members = await this.chatMemberRepository.findChatMembers(groupId);
      if (members.length <= 1) return;
    }
    throw new ConflictException({
      message: 'The last admin cannot leave or step down while others remain',
      userMessage: 'Nombra a otro admin antes de salir.',
    });
  }

  /**
   * Only a group (type 3) has a roster that can change. Type 0 is a public
   * room with no membership, type 1 is saved-messages (one person by
   * definition) and type 2 is a DM, which IS its two participants — adding a
   * third would silently turn a private conversation into a group.
   *
   * The previous check ran only for type 3, so every other type fell straight
   * through to the write with no permission check at all.
   */
  private assertMembershipIsMutable(chat: { type: number }): void {
    if (chat.type !== 3) {
      throw new ForbiddenException({
        message: `Chat type ${chat.type} has fixed membership`,
        code: ApiErrorCode.CHAT_MEMBERSHIP_FIXED,
        userMessage: 'La lista de miembros de este chat no se puede modificar.',
      });
    }
  }

  /** Only a group admin may rename the group or change who is in it. */
  private async assertRequesterIsAdmin(
    groupId: number,
    requestingUserUuid: string,
  ): Promise<void> {
    const requester = await this.chatMemberRepository.findUserInChat(
      groupId,
      requestingUserUuid,
    );
    if (!requester || requester.role !== 'admin') {
      throw new ForbiddenException({
        message: 'Only group admins can manage this group',
        code: ApiErrorCode.CHAT_GROUP_NO_ACCESS,
        userMessage: 'Solo los administradores pueden hacer esto.',
      });
    }
  }

  async setPinned(
    chatId: number,
    uuid: string,
    pinned: boolean,
  ): Promise<void> {
    await this.ensurePublicChatMember(chatId, uuid);
    await this.chatMemberRepository.setPinned(chatId, uuid, pinned);
  }

  async setMuted(chatId: number, uuid: string, muted: boolean): Promise<void> {
    await this.ensurePublicChatMember(chatId, uuid);
    await this.chatMemberRepository.setMuted(chatId, uuid, muted);
  }

  /**
   * A public (type 0) chat has no member rows, so pin/mute would update
   * nothing. The caller's row is created on first use; writing stays refused
   * by type, so a row there never lets a player post.
   */
  private async ensurePublicChatMember(
    chatId: number,
    uuid: string,
  ): Promise<void> {
    const chat = await this.chatRepository.findChatById(chatId);
    if (!chat || chat.type !== 0) return;
    const existing = await this.chatMemberRepository.findUserInChat(
      chatId,
      uuid,
    );
    if (!existing) {
      await this.chatMemberRepository.addChatMember(chatId, uuid, 'member');
    }
  }

  /**
   * Adds reactions, delivery status and readBy (other members who read it) to
   * message rows. Shared by the chat builder (last 50) and the history pages so
   * both carry the same fields. `members` may be passed to save a query.
   */
  async enrichMessages<T extends { id: number; uuid?: string | null }>(
    chatId: number,
    rows: T[],
    _requester: string,
    members?: { uuid: string }[],
  ): Promise<
    (T & {
      reactions: { emoji: string; by: string[] }[];
      status: 'sent' | 'delivered' | 'read';
      readBy: string[];
      answers?: MeetAnswers;
    })[]
  > {
    const messageIds = rows.map((m) => m.id);
    // One query for the whole page, and only when it holds a Quedada.
    const meetIds = rows
      .filter((m) => (m as { type?: string | null }).type === 'meet')
      .map((m) => m.id);
    const [reactionRows, readRows, chatMembers, meetRows] = await Promise.all([
      this.chatMessageRepository.findReactionsForMessages(messageIds),
      this.chatMessageRepository.findReadsForMessages(messageIds),
      members ?? this.chatMemberRepository.findChatMembers(chatId),
      this.meetRepository.findAnswersForMessages(meetIds),
    ]);

    const reactionsByMsg = new Map<number, Map<string, string[]>>();
    for (const r of reactionRows) {
      if (!reactionsByMsg.has(r.messageId))
        reactionsByMsg.set(r.messageId, new Map());
      const em = reactionsByMsg.get(r.messageId)!;
      em.set(r.emoji, [...(em.get(r.emoji) ?? []), r.uuid]);
    }
    const readsByMsg = new Map<number, Set<string>>();
    for (const rd of readRows) {
      if (!readsByMsg.has(rd.messageId))
        readsByMsg.set(rd.messageId, new Set());
      readsByMsg.get(rd.messageId)!.add(rd.uuid);
    }
    const meetByMsg = new Map<number, MeetAnswers>();
    for (const r of meetRows) {
      const entry = meetByMsg.get(r.messageId) ?? { yes: [], no: [] };
      entry[r.answer].push(r.uuid);
      meetByMsg.set(r.messageId, entry);
    }
    const memberUuids = chatMembers.map((m) => m.uuid);

    return rows.map((m) => {
      const emojiMap = reactionsByMsg.get(m.id);
      const reactions = emojiMap
        ? Array.from(emojiMap.entries()).map(([emoji, by]) => ({ emoji, by }))
        : [];
      const others = memberUuids.filter((u) => u !== m.uuid);
      const readSet = readsByMsg.get(m.id);
      const readByAll =
        others.length > 0 && others.every((u) => readSet?.has(u));
      const deliveredToAny = others.some((u) => this.presence.isOnline(u));
      const status: 'sent' | 'delivered' | 'read' = readByAll
        ? 'read'
        : deliveredToAny
          ? 'delivered'
          : 'sent';
      const readBy = others.filter((u) => readSet?.has(u));
      const isMeet = (m as { type?: string | null }).type === 'meet';
      return {
        ...m,
        reactions,
        status,
        readBy,
        ...(isMeet
          ? { answers: meetByMsg.get(m.id) ?? { yes: [], no: [] } }
          : {}),
      };
    });
  }

  private async buildGroupFromChat(
    chat: RotomChat,
    requestingUserUuid: string,
  ): Promise<Group> {
    // Get recent messages
    const messages = await this.chatMessageRepository.findChatMessages(
      chat.id,
      50,
    );

    // Get members
    const members = await this.chatMemberRepository.findChatMembers(chat.id);

    // Determine chat name and image based on type
    let chatName = chat.name;
    let chatImage = chat.image || 'default.webp';

    if (chat.type === 0 || chat.type === 3) {
      // Public or group chat - use configured name and image
      chatName = chat.name;
      chatImage = `${ASSET.smartrotom.img}/apps/chatapp/${chatImage}`;
    } else if (chat.type === 1) {
      // Single user chat (saved messages)
      chatName = 'Mensajes guardados';
      chatImage = minecraftAvatarUrl(requestingUserUuid);
    } else if (chat.type === 2) {
      // Private chat - get other user's name
      const otherPlayerUUID = chat.name
        .split('_')
        .filter((name) => name !== requestingUserUuid)[0];
      if (otherPlayerUUID) {
        const otherUser =
          await this.chatUserRepository.findUserByUuid(otherPlayerUUID);
        chatName = otherUser?.username || 'Unknown User';
        chatImage = minecraftAvatarUrl(otherPlayerUUID);
      } else {
        chatName = 'Private Chat';
        chatImage = minecraftAvatarUrl(requestingUserUuid);
      }
    }

    // ── Enrichment: reactions, read receipts / status, unread, presence, flags ──
    const [enrichedMessages, flags, unread] = await Promise.all([
      this.enrichMessages(chat.id, messages, requestingUserUuid, members),
      this.chatMemberRepository.findMemberFlags(chat.id, requestingUserUuid),
      // Counted over the chat's whole history, not just the 50 loaded above.
      this.chatMessageRepository.countUnreadMessages(
        chat.id,
        requestingUserUuid,
      ),
    ]);
    const memberUuids = members.map((m) => m.uuid);

    let presence: PresenceStatus | undefined;
    if (chat.type === 2) {
      const other = memberUuids.find((u) => u !== requestingUserUuid);
      if (other) presence = this.presence.get(other);
    }

    return {
      id: chat.id,
      name: chatName,
      type: chat.type,
      description: chat.description,
      image: chatImage,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt!,
      messages: enrichedMessages,
      unread,
      members: members,
      presence,
      pinned: flags.pinned,
      muted: flags.muted,
    };
  }
}
