import {
  Injectable,
  Inject,
  forwardRef,
  HttpException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ChatService, CreateChatRequest } from './services/chat.service';
import { MessageService } from './services/message.service';
import { GroupService, SystemLine } from './services/group.service';
import { CallService, CallSession } from './services/call.service';
import { SocketsGateway } from '../../_utils/sockets/sockets.gateway';
import { MeetAnswerResponse, RotomMessage } from './entities/message.entity';
import { Group } from './entities/group.entity';
import { ChatMemberRole } from '@/_db/schema/SmartRotomChat';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { Logger } from 'nestjs-pino';
import {
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { IMemberRepository } from './repositories/interfaces/chat-member.repository.interface';
import { IMessageRepository } from './repositories/interfaces/chat-message.repository.interface';
import { CLIENT_MESSAGE_TYPES } from './dto/message.dto';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ModerationService } from '@api/boffmedia/moderation/moderation.service';
import {
  REPORT_REASON,
  REPORTABLE_CONTENT,
  ReportReason,
} from '@/_db/schema/BoffMediaModeration';
import { BlockService } from './services/block.service';
import { DmNoticeService } from './services/dm-notice.service';
import { ModuleRef } from '@nestjs/core';
import type { StarbankFacadeService } from '../starbank/starbank.facade.service';
import { MoneyMessageDto } from './dto/money.dto';
import {
  BlockedPlayer,
  MessageReportReason,
  ReportMessageResult,
} from './dto/block.dto';

/** Longest slice of a message copied into a report's detail (plan C1). */
const REPORT_EXCERPT_LENGTH = 400;

/** Reason as the player sees it, and the moderation reason it files under. */
const REPORT_REASONS: Record<
  MessageReportReason,
  { label: string; reason: ReportReason }
> = {
  spam: { label: 'Spam o publicidad', reason: REPORT_REASON.SPAM },
  harassment: { label: 'Acoso o insultos', reason: REPORT_REASON.HARASSMENT },
  inappropriate: {
    label: 'Contenido inapropiado',
    reason: REPORT_REASON.OTHER,
  },
  impersonation: {
    label: 'Se hace pasar por otra persona',
    reason: REPORT_REASON.OTHER,
  },
};

/** What moderators read for a message kind that has no text of its own. */
const KIND_LABELS: Record<string, string> = {
  image: '[Foto]',
  sticker: '[Sticker]',
  document: '[Documento]',
  waypoint: '[Ubicación]',
  video: '[Vídeo]',
  call: '[Llamada]',
  system: '[Mensaje del sistema]',
};

/**
 * The text of a message as moderators should read it: the content for text-like
 * kinds, a plain label for every other kind (never the raw payload), cut to 400
 * characters.
 */
export function reportExcerpt(
  type: string | null | undefined,
  content: string,
): string {
  const kind = type ?? 'text';
  const text =
    kind === 'text' || kind === 'emoji' || kind === 'chat'
      ? content.replace(/\s+/g, ' ').trim()
      : (KIND_LABELS[kind] ?? '[Mensaje no compatible]');
  const chars = Array.from(text);
  return chars.length > REPORT_EXCERPT_LENGTH
    ? `${chars.slice(0, REPORT_EXCERPT_LENGTH - 1).join('')}…`
    : text;
}

export interface CreateChatMessageRequest {
  uuid: string;
  message: string;
  type: string;
  replyToId?: number | null;
}

@Injectable()
export class ChatappFacadeService {
  constructor(
    private readonly logger: Logger,

    private readonly chatService: ChatService,
    private readonly messageService: MessageService,
    private readonly groupService: GroupService,
    private readonly callService: CallService,
    private readonly blockService: BlockService,
    private readonly moderation: ModerationService,
    @Inject(forwardRef(() => SocketsGateway))
    private readonly socketGateway: SocketsGateway,
    private readonly wingullFacadeService: WingullFacadeService,
    @Inject(CHAT_MESSAGE_REPOSITORY_TOKEN)
    private readonly chatMessageRepository: IMessageRepository,
    @Inject(CHAT_MEMBER_REPOSITORY_TOKEN)
    private readonly chatMemberRepository: IMemberRepository,
    private readonly moduleRef: ModuleRef,
    private readonly dmNotice: DmNoticeService,
  ) {}

  private starbankFacade?: StarbankFacadeService;

  /**
   * Starbank is reached lazily, at send time, on purpose. A module import closes
   * Starbank -> Notifications -> Sockets -> Chatapp, and even a top-level file import
   * of the facade closes notifications.service -> sockets.gateway -> this file ->
   * starbank.facade -> payment-request.service -> notifications.service, which leaves
   * a constructor dependency undefined at boot. Keep both out of this file's top level.
   */
  private async starbank(): Promise<StarbankFacadeService> {
    if (!this.starbankFacade) {
      const { StarbankFacadeService: token } =
        await import('../starbank/starbank.facade.service');
      this.starbankFacade = this.moduleRef.get(token, { strict: false });
    }
    return this.starbankFacade;
  }

  // ==================== CHAT MANAGEMENT ====================

  async createChat(createChatRequest: CreateChatRequest): Promise<number> {
    try {
      return await this.chatService.createChat(createChatRequest);
    } catch (error: any) {
      this.logger.error('Error creating chat:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create chat: ${error.message}`);
    }
  }

  async getChats(uuid: string): Promise<Group[]> {
    try {
      return await this.groupService.getUserGroups(uuid);
    } catch (error: any) {
      this.logger.error(`Error getting chats for user ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve chats: ${error.message}`);
    }
  }

  async getChatById(
    chatId: number,
    requestingUserUuid: string,
  ): Promise<Group> {
    try {
      return await this.groupService.getGroupById(chatId, requestingUserUuid);
    } catch (error: any) {
      this.logger.error(`Error getting chat ${chatId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve chat: ${error.message}`);
    }
  }

  // ==================== MESSAGE MANAGEMENT ====================

  async getMessages(
    chatId: number,
    actor: string,
    limit?: number,
    before?: number,
  ): Promise<RotomMessage[]> {
    try {
      await this.chatService.assertCanRead(chatId, actor);
      const page = await this.messageService.getMessages(chatId, limit, before);
      return await this.groupService.enrichMessages(chatId, page, actor);
    } catch (error: any) {
      this.logger.error(`Error getting messages for chat ${chatId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve messages: ${error.message}`);
    }
  }

  async createMessage(
    chatId: number,
    createMessageRequest: CreateChatMessageRequest,
  ): Promise<RotomMessage> {
    try {
      // call, system and chat rows are written by the server only; refuse
      // before any read or write so a forged kind leaves no trace.
      // An absent type keeps today's behaviour (the column defaults to text).
      if (
        createMessageRequest.type !== undefined &&
        !(CLIENT_MESSAGE_TYPES as readonly string[]).includes(
          createMessageRequest.type,
        )
      ) {
        throw new BadRequestException('Invalid message type');
      }
      const chat = await this.chatService.assertCanWrite(
        chatId,
        createMessageRequest.uuid,
      );
      // A Quedada needs someone else to meet: Mensajes guardados (type 1) is
      // a chat of one. Same 403 family as the other chat-type refusals.
      if (createMessageRequest.type === 'meet' && chat.type === 1) {
        throw new ForbiddenException({
          message: 'A Quedada cannot be posted in a personal chat',
          code: ApiErrorCode.CHAT_MEMBERSHIP_FIXED,
          userMessage: 'Necesita a alguien más en el chat.',
        });
      }
      // A DM is closed by a block from either side. Group messages are not:
      // a block stops DMs and group adds only (plan Q6).
      let dmPeers: string[] = [];
      if (chat.type === 2) {
        const members = await this.chatMemberRepository.findChatMembers(chatId);
        dmPeers = members
          .map((m) => m.uuid)
          .filter((u) => u !== createMessageRequest.uuid);
        await this.blockService.assertNotBlocked(
          createMessageRequest.uuid,
          members.map((m) => m.uuid),
        );
      }

      const { messageId, message } = await this.messageService.createMessage(
        chatId,
        createMessageRequest,
      );

      // Emit message to all chat members via WebSocket
      await this.emitMessageToChat(
        chatId,
        messageId,
        message,
        createMessageRequest,
      );

      // DM only: one in-game line for the other player. Fire and forget, never
      // awaited, and it swallows its own failures (RF-91).
      if (chat.type === 2) {
        void this.dmNotice.notify(chatId, createMessageRequest.uuid, dmPeers);
      }

      // If this is a text message sent to global chat (chatId -1), broadcast to Minecraft
      if (chatId === -1 && createMessageRequest.type === 'text') {
        try {
          await this.wingullFacadeService.globalchat(
            createMessageRequest.uuid,
            createMessageRequest.message,
          );
          this.logger.log(
            `Broadcasted global chat message to Minecraft from ${createMessageRequest.uuid}`,
          );
        } catch (minecraftError) {
          this.logger.error('Error broadcasting to Minecraft:', minecraftError);
          // Don't throw - message was already saved and sent to web clients
        }
      }

      return message;
    } catch (error: any) {
      this.logger.error(`Error creating message in chat ${chatId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create message: ${error.message}`);
    }
  }

  /**
   * Pay the other player of a DM from the caller's MAIN account to theirs, then post the
   * `money` card. The card is written only after the transfer resolved. The transfer runs
   * under `chat_<clientKey>` (Starbank replays a repeated key and returns the original
   * transaction id), and an existing card for that key is returned untouched, so a retry
   * after any failure never moves money twice nor posts the card twice.
   */
  async sendMoney(
    chatId: number,
    actor: string,
    dto: Pick<MoneyMessageDto, 'amount' | 'concept'>,
    clientKey: string,
  ): Promise<RotomMessage> {
    try {
      // 404 unknown chat, 403 type 0 or not a member.
      const chat = await this.chatService.assertCanWrite(chatId, actor);
      if (chat.type !== 2) {
        throw new BadRequestException({
          message: 'Money can only be sent in a direct chat',
          userMessage: 'Solo en chats directos.',
        });
      }
      const members = await this.chatMemberRepository.findChatMembers(chatId);
      const peer = members.find((m) => m.uuid !== actor)?.uuid;
      if (!peer) {
        throw new BadRequestException({
          message: 'Direct chat without a second player',
          userMessage: 'Solo en chats directos.',
        });
      }
      await this.blockService.assertNotBlocked(actor, [peer]);

      const serverKey = `chat_${clientKey}`;
      const existing = await this.chatMessageRepository.findMoneyMessageByKey(
        chatId,
        actor,
        serverKey,
      );
      if (existing) {
        return {
          id: existing.id,
          type: 'money',
          text: existing.content,
          date: existing.createdAt,
          uuid: actor,
          editedAt: existing.editedAt ?? null,
          replyTo: null,
        };
      }

      const starbank = await this.starbank();
      const fromMain = await starbank.getMainAccount(actor);
      if (!fromMain) {
        throw new NotFoundException({
          message: 'Sender has no MAIN account',
          userMessage: 'No tienes una cuenta personal en Starbank.',
        });
      }
      const toMain = await starbank.getMainAccount(peer);
      if (!toMain) {
        throw new NotFoundException({
          message: 'Recipient has no MAIN account',
          userMessage: 'Este jugador no tiene una cuenta personal en Starbank.',
        });
      }

      const concept = dto.concept?.trim() || 'Envío por chat';
      const { transactionId } = await starbank.transfer(
        fromMain.id,
        toMain.id,
        dto.amount,
        concept,
        { serverAuthed: false, mcUuid: actor },
        serverKey,
      );

      const content = JSON.stringify({
        amount: dto.amount,
        concept,
        fromUuid: actor,
        toUuid: peer,
        transactionId,
        idempotencyKey: serverKey,
      });
      const { insertId } = await this.chatMessageRepository.createMessage({
        chatId,
        content,
        senderUUID: actor,
        type: 'money',
        replyToId: null,
      });
      const createdAt = new Date();
      const message: RotomMessage = {
        id: insertId,
        type: 'money',
        text: content,
        date: createdAt,
        uuid: actor,
        editedAt: null,
        replyTo: null,
      };
      await this.emitToChatMembers(chatId, 'chat:message', {
        chatId,
        id: insertId,
        type: 'money',
        content,
        createdAt,
        uuid: actor,
        editedAt: null,
        replyTo: null,
      });
      void this.dmNotice.notify(chatId, actor, [peer]);
      return message;
    } catch (error: any) {
      this.logger.error(`Error sending money in chat ${chatId}:`, error);
      // BANK_* and CHAT_* errors have to reach the client as themselves.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to send money: ${error.message}`);
    }
  }

  /**
   * Official announcement from Gobierno, written by the server into the
   * Megafonia chat (type 0). The channel is public, so the live event goes to
   * every connected socket. Throws on failure; the caller decides to log.
   */
  async postAnnouncement(
    byUuid: string,
    speaker: string,
    text: string,
  ): Promise<RotomMessage> {
    const chatId = await this.chatService.getOrCreateMegafoniaChat();
    const { messageId, message } = await this.messageService.createMessage(
      chatId,
      {
        uuid: byUuid,
        type: 'announcement',
        message: JSON.stringify({ speaker, text }),
      },
    );
    for (const socketData of this.socketGateway.users.values()) {
      this.socketGateway.emitToUuid(socketData.uuid, 'chat:message', {
        chatId,
        id: messageId,
        type: 'announcement',
        content: message.text,
        createdAt: message.date,
        uuid: byUuid,
        editedAt: null,
        replyTo: null,
      });
    }
    return message;
  }

  async createGlobalMessage(
    createMessageRequest: CreateChatMessageRequest,
  ): Promise<RotomMessage> {
    // Same whitelist as createMessage: a global row is broadcast to every socket,
    // so a forged money card, announcement or system line must never get in.
    if (
      createMessageRequest.type !== undefined &&
      !(CLIENT_MESSAGE_TYPES as readonly string[]).includes(
        createMessageRequest.type,
      )
    ) {
      throw new BadRequestException('Invalid message type');
    }
    try {
      this.logger.log('Creating global message:', createMessageRequest);
      const { messageId, message } =
        await this.messageService.createGlobalMessage(createMessageRequest);

      this.logger.log('Created global message with ID:', messageId);

      // Emit global message via WebSocket
      await this.emitGlobalMessage(messageId, message, createMessageRequest);

      return message;
    } catch (error: any) {
      this.logger.error('Error creating global message:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create global message: ${error.message}`);
    }
  }

  async updateMessage(
    messageId: number,
    content: string,
    senderUuid: string,
  ): Promise<RotomMessage> {
    try {
      // Same gate as every other message write: the caller must still be a
      // member of the chat the message lives in.
      const chatId = await this.resolveMessageChatId(messageId);
      await this.chatService.assertCanWrite(chatId, senderUuid);
      const updated = await this.messageService.updateMessage(
        messageId,
        content,
        senderUuid,
      );
      await this.emitToChatMembers(chatId, 'chat:message:edited', {
        chatId,
        id: messageId,
        content: updated.text,
        editedAt: updated.editedAt,
      });
      return updated;
    } catch (error: any) {
      this.logger.error(`Error updating message ${messageId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update message: ${error.message}`);
    }
  }

  async deleteMessage(
    messageId: number,
    senderUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const chatId = await this.messageService.deleteMessage(
        messageId,
        senderUuid,
      );
      if (chatId !== null) {
        await this.emitToChatMembers(chatId, 'chat:message:deleted', {
          chatId,
          messageId,
        });
      }
      return {
        success: true,
        message: 'Message deleted successfully',
      };
    } catch (error: any) {
      this.logger.error(`Error deleting message ${messageId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete message: ${error.message}`);
    }
  }

  async markMessageAsRead(
    messageId: number,
    uuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const chatId = await this.resolveMessageChatId(messageId);
      // Reading is allowed in the public Megafonia chat, where writing is not.
      const chat = await this.chatService.assertCanRead(chatId, uuid);
      await this.messageService.markMessageAsRead(messageId, uuid);
      if (chat.type !== 0) {
        await this.emitToChatMembers(chatId, 'chat:read', {
          chatId,
          messageId,
          uuid,
        });
      }
      return {
        success: true,
        message: 'Message marked as read',
      };
    } catch (error: any) {
      this.logger.error(`Error marking message ${messageId} as read:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to mark message as read: ${error.message}`);
    }
  }

  async markChatAsRead(
    chatId: number,
    uuid: string,
  ): Promise<{ success: boolean; message: string; marked: number }> {
    try {
      // Reading is allowed in the public Megafonia chat, where writing is not.
      const chat = await this.chatService.assertCanRead(chatId, uuid);
      const messageIds = await this.messageService.markChatAsRead(chatId, uuid);
      if (messageIds.length > 0 && chat.type !== 0) {
        await this.emitToChatMembers(chatId, 'chat:read:bulk', {
          chatId,
          messageIds,
          uuid,
        });
      }
      return {
        success: true,
        message: `Marked ${messageIds.length} message(s) as read`,
        marked: messageIds.length,
      };
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Error marking chat ${chatId} as read:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to mark chat as read: ${error.message}`);
    }
  }

  async toggleReaction(
    messageId: number,
    uuid: string,
    emoji: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const messageChatId = await this.resolveMessageChatId(messageId);
      await this.chatService.assertCanWrite(messageChatId, uuid);
      const { chatId, reactions } = await this.messageService.toggleReaction(
        messageId,
        uuid,
        emoji,
      );
      await this.emitToChatMembers(messageChatId, 'chat:reaction', {
        chatId,
        messageId,
        reactions,
      });
      return { success: true, message: 'Reaction updated' };
    } catch (error: any) {
      this.logger.error(`Error toggling reaction on ${messageId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to toggle reaction: ${error.message}`);
    }
  }

  /**
   * Answer (yes/no) or clear (null) the actor's place in a Quedada. Members
   * only; the answers go to the chat's members and nobody else.
   */
  async answerMeet(
    messageId: number,
    actor: string,
    answer: 'yes' | 'no' | null,
  ): Promise<MeetAnswerResponse> {
    try {
      const chatId = await this.resolveMessageChatId(messageId);
      await this.chatService.assertCanWrite(chatId, actor);
      const answers = await this.messageService.setMeetAnswer(
        messageId,
        actor,
        answer,
      );
      await this.emitToChatMembers(chatId, 'chat:message:answered', {
        chatId,
        messageId,
        answers,
      });
      return { messageId, answers };
    } catch (error: any) {
      this.logger.error(`Error answering meet ${messageId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to answer meet: ${error.message}`);
    }
  }

  async setChatPinned(
    chatId: number,
    uuid: string,
    pinned: boolean,
  ): Promise<{ success: boolean; message: string }> {
    // A non-member has no row, so the write below would touch nothing and
    // still report success. Type 0 passes and gets its row created.
    await this.chatService.assertCanRead(chatId, uuid);
    await this.groupService.setPinned(chatId, uuid, pinned);
    return { success: true, message: pinned ? 'Chat pinned' : 'Chat unpinned' };
  }

  async setChatMuted(
    chatId: number,
    uuid: string,
    muted: boolean,
  ): Promise<{ success: boolean; message: string }> {
    await this.chatService.assertCanRead(chatId, uuid);
    await this.groupService.setMuted(chatId, uuid, muted);
    return { success: true, message: muted ? 'Chat muted' : 'Chat unmuted' };
  }

  // ==================== BLOCKS AND REPORTS ====================

  async getBlocks(blocker: string): Promise<BlockedPlayer[]> {
    return this.blockService.list(blocker);
  }

  async blockPlayer(
    blocker: string,
    target: string,
  ): Promise<{ success: boolean; message: string }> {
    await this.blockService.block(blocker, target);
    return { success: true, message: 'Player blocked' };
  }

  async unblockPlayer(
    blocker: string,
    target: string,
  ): Promise<{ success: boolean; message: string }> {
    await this.blockService.unblock(blocker, target);
    return { success: true, message: 'Player unblocked' };
  }

  /**
   * Files a moderation report for one message. The reader must belong to the
   * chat and cannot report their own message. The report keeps a copy of the
   * text (reason label + excerpt) in `detail`, so moderators still have it if
   * the author deletes the message (plan C1). Megafonía (type 0) carries
   * only Gobierno's announcements, read-only for players, so it is refused.
   */
  async reportMessage(
    messageId: number,
    reporterUserId: number,
    reporterUuid: string,
    reason: MessageReportReason,
  ): Promise<ReportMessageResult> {
    const chatId = await this.resolveMessageChatId(messageId);
    const chat = await this.chatService.assertCanRead(chatId, reporterUuid);
    if (chat.type === 0) {
      throw new ForbiddenException({
        message: `Chat ${chatId} announcements cannot be reported`,
        code: ApiErrorCode.CHAT_NOT_MEMBER,
        userMessage: 'Los avisos de Megafonía no se pueden denunciar.',
      });
    }
    const message = await this.chatMessageRepository.findMessageById(messageId);
    if (!message) {
      throw new NotFoundException({
        message: `Message ${messageId} not found`,
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'Este chat no existe.',
      });
    }
    if (message.uuid === reporterUuid) {
      throw new BadRequestException('You cannot report your own message');
    }

    const mapped = REPORT_REASONS[reason];
    const ack = await this.moderation.report(
      reporterUserId,
      {
        contentType: REPORTABLE_CONTENT.CHAT_MESSAGE,
        contentId: String(messageId),
        reason: mapped.reason,
        detail: `${mapped.label} · «${reportExcerpt(message.type, message.content)}»`,
      },
      { dedicatedEntry: true },
    );
    if (ack.reportId == null) {
      // Filed, but the read-back found nothing: a made-up id would hide that.
      throw new Error(
        `Report for message ${messageId} was filed but its id could not be read back.`,
      );
    }
    return { reportId: ack.reportId, duplicate: ack.duplicate };
  }

  // ==================== GROUP MANAGEMENT ====================

  async addMemberToGroup(
    groupId: number,
    uuid: string,
    requestingUserUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const line = await this.groupService.addMemberToGroup(
        groupId,
        uuid,
        requestingUserUuid,
      );
      await this.emitSystemLine(line);
      return {
        success: true,
        message: 'Member added to group successfully',
      };
    } catch (error: any) {
      this.logger.error(`Error adding member to group ${groupId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to add member to group: ${error.message}`);
    }
  }

  async removeMemberFromGroup(
    groupId: number,
    uuid: string,
    requestingUserUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const line = await this.groupService.removeMemberFromGroup(
        groupId,
        uuid,
        requestingUserUuid,
      );
      await this.emitSystemLine(line);
      return {
        success: true,
        message: 'Member removed from group successfully',
      };
    } catch (error: any) {
      this.logger.error(`Error removing member from group ${groupId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to remove member from group: ${error.message}`);
    }
  }

  async renameGroup(
    groupId: number,
    name: string,
    requestingUserUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const line = await this.groupService.renameGroup(
        groupId,
        name,
        requestingUserUuid,
      );
      await this.emitSystemLine(line);
      return { success: true, message: 'Group renamed successfully' };
    } catch (error: any) {
      this.logger.error(`Error renaming group ${groupId}:`, error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to rename group: ${error.message}`);
    }
  }

  async setMemberRole(
    groupId: number,
    uuid: string,
    role: ChatMemberRole,
    requestingUserUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const line = await this.groupService.setMemberRole(
        groupId,
        uuid,
        role,
        requestingUserUuid,
      );
      if (line) await this.emitSystemLine(line);
      return { success: true, message: 'Member role updated successfully' };
    } catch (error: any) {
      this.logger.error(`Error setting role in group ${groupId}:`, error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to set member role: ${error.message}`);
    }
  }

  // ==================== CALL MANAGEMENT ====================

  async initiateCall(chatId: number, callerUuid: string): Promise<CallSession> {
    try {
      const callSession = await this.callService.initializeCall(
        chatId,
        callerUuid,
      );

      // Emit call signal to all chat members
      await this.emitCallToChat(callSession);

      return callSession;
    } catch (error: any) {
      this.logger.error(`Error initiating call in chat ${chatId}:`, error);
      if (error instanceof HttpException) throw error;
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to initiate call: ${error.message}`);
    }
  }

  async endCall(
    chatId: number,
    actor: string,
    startTime: number,
  ): Promise<RotomMessage> {
    try {
      await this.chatService.assertCanWrite(chatId, actor);
      const { messageId, duration } = await this.callService.endCall(
        chatId,
        actor,
        startTime,
      );

      return {
        id: messageId,
        text: duration.toString(),
        date: new Date(),
        uuid: actor,
      };
    } catch (error: any) {
      this.logger.error(`Error ending call in chat ${chatId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to end call: ${error.message}`);
    }
  }

  // ==================== PRIVATE HELPER METHODS ====================

  private async resolveMessageChatId(messageId: number): Promise<number> {
    const chatId =
      await this.chatMessageRepository.findMessageChatId(messageId);
    if (chatId === null || chatId === undefined) {
      throw new NotFoundException({
        message: `Message ${messageId} not found`,
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'Este chat no existe.',
      });
    }
    return chatId;
  }

  /** Deliver to every socket of every chat member, and to nobody else. */
  private async emitToChatMembers(
    chatId: number,
    event: string,
    payload: unknown,
  ): Promise<void> {
    try {
      const members = await this.chatMemberRepository.findChatMembers(chatId);
      for (const member of members) {
        this.socketGateway.emitToUuid(member.uuid, event, payload);
      }
    } catch (error: any) {
      this.logger.error(`Error emitting ${event} to chat ${chatId}:`, error);
      // Already persisted; a failed fan-out must not fail the request.
    }
  }

  /**
   * A system row is a message like any other for the clients: chat:message to
   * every current member, so open lists refetch the chat (no extra event).
   */
  private async emitSystemLine(line: SystemLine): Promise<void> {
    await this.emitToChatMembers(line.chatId, 'chat:message', {
      chatId: line.chatId,
      id: line.id,
      type: 'system',
      content: line.content,
      createdAt: line.createdAt,
      uuid: line.uuid,
      editedAt: null,
      replyTo: null,
    });
  }

  private async emitMessageToChat(
    chatId: number,
    messageId: number,
    message: RotomMessage,
    createMessageRequest: CreateChatMessageRequest,
  ): Promise<void> {
    try {
      // Get chat members for targeted message sending
      // Members only. A legacy branch fanned chat id 1 out to every socket, but id 1 is an
      // ordinary chat (on dev it is a player's «Mensajes guardados»), so it leaked (PF1 RF-P4).
      const chatMembers = await this.getChatMembersForSocket(
        chatId,
        createMessageRequest.uuid,
      );

      let sentToSelf = true;

      for (const member of chatMembers) {
        const socket = this.socketGateway.users.get(member.uuid);

        if (
          socket &&
          (member.uuid !== createMessageRequest.uuid || !sentToSelf)
        ) {
          this.socketGateway.server.to(socket.socketId).emit('chat:message', {
            chatId,
            id: messageId,
            type: createMessageRequest.type,
            content: message.text,
            createdAt: new Date(),
            uuid: createMessageRequest.uuid,
            editedAt: null,
            replyTo: message.replyTo ?? null,
            ...(message.answers ? { answers: message.answers } : {}),
          });

          if (member.uuid === createMessageRequest.uuid) {
            sentToSelf = true;
          }
        }
      }
    } catch (error: any) {
      this.logger.error('Error emitting message to chat:', error);
      // Don't throw error here as message was already saved
    }
  }

  private async emitGlobalMessage(
    messageId: number,
    message: RotomMessage,
    createMessageRequest: CreateChatMessageRequest,
  ): Promise<void> {
    try {
      this.logger.log('Emitting global message via WebSocket');
      this.logger.log(
        'Current connected users:',
        Array.from(this.socketGateway.users.keys()),
      );
      for (const socketData of this.socketGateway.users.values()) {
        this.logger.log('Emitting global message to:', socketData.uuid);
        const socket = this.socketGateway.users.get(socketData.uuid);
        this.logger.log('Socket data:', socket);
        if (socket) {
          this.socketGateway.server.to(socket.socketId).emit('chat:message', {
            chatId: -1,
            id: messageId,
            type: createMessageRequest.type,
            content: message.text,
            createdAt: new Date(),
            uuid: createMessageRequest.uuid,
          });
        }
      }
    } catch (error: any) {
      this.logger.error('Error emitting global message:', error);
    }
  }

  private async emitCallToChat(callSession: CallSession): Promise<void> {
    try {
      const { caller, users } = callSession;

      // Get caller socket
      const callerSocket = this.socketGateway.users.get(caller);
      if (callerSocket) {
        this.logger.log('Emitting call to caller:', caller);
        this.socketGateway.server
          .to(callerSocket.socketId)
          .emit('chat:call', callSession);
      }

      // Emit to all other call participants
      for (const user of users) {
        if (user.uuid !== caller) {
          const userSocket = this.socketGateway.users.get(user.uuid);
          if (userSocket) {
            this.socketGateway.server
              .to(userSocket.socketId)
              .emit('chat:call', callSession);
          }
        }
      }
    } catch (error: any) {
      this.logger.error('Error emitting call to chat:', error);
      // Don't throw error here as call was already initialized
    }
  }

  private async getChatMembersForSocket(
    chatId: number,
    requestUuid: string,
  ): Promise<{ uuid: string }[]> {
    try {
      return await this.groupService
        .getGroupById(chatId, requestUuid)
        .then((group) => group.members);
    } catch (error: any) {
      this.logger.error('Error getting chat members for socket:', error);
      return [];
    }
  }
}
