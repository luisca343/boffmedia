import {
  Injectable,
  Inject,
  forwardRef,
  HttpException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ChatService, CreateChatRequest } from './services/chat.service';
import { MessageService } from './services/message.service';
import { GroupService } from './services/group.service';
import { CallService, CallSession } from './services/call.service';
import { SocketsGateway } from '../../_utils/sockets/sockets.gateway';
import { RotomMessage } from './entities/message.entity';
import { Group } from './entities/group.entity';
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
    @Inject(forwardRef(() => SocketsGateway))
    private readonly socketGateway: SocketsGateway,
    private readonly wingullFacadeService: WingullFacadeService,
    @Inject(CHAT_MESSAGE_REPOSITORY_TOKEN)
    private readonly chatMessageRepository: IMessageRepository,
    @Inject(CHAT_MEMBER_REPOSITORY_TOKEN)
    private readonly chatMemberRepository: IMemberRepository,
  ) {}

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
      await this.chatService.assertCanWrite(chatId, createMessageRequest.uuid);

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

  async createGlobalMessage(
    createMessageRequest: CreateChatMessageRequest,
  ): Promise<RotomMessage> {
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
      await this.chatService.assertCanWrite(chatId, uuid);
      await this.messageService.markMessageAsRead(messageId, uuid);
      await this.emitToChatMembers(chatId, 'chat:read', {
        chatId,
        messageId,
        uuid,
      });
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
      await this.chatService.assertCanWrite(chatId, uuid);
      const messageIds = await this.messageService.markChatAsRead(chatId, uuid);
      if (messageIds.length > 0) {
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

  async setChatPinned(
    chatId: number,
    uuid: string,
    pinned: boolean,
  ): Promise<{ success: boolean; message: string }> {
    await this.groupService.setPinned(chatId, uuid, pinned);
    return { success: true, message: pinned ? 'Chat pinned' : 'Chat unpinned' };
  }

  async setChatMuted(
    chatId: number,
    uuid: string,
    muted: boolean,
  ): Promise<{ success: boolean; message: string }> {
    await this.groupService.setMuted(chatId, uuid, muted);
    return { success: true, message: muted ? 'Chat muted' : 'Chat unmuted' };
  }

  // ==================== GROUP MANAGEMENT ====================

  async addMemberToGroup(
    groupId: number,
    uuid: string,
    requestingUserUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.groupService.addMemberToGroup(
        groupId,
        uuid,
        requestingUserUuid,
      );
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
      await this.groupService.removeMemberFromGroup(
        groupId,
        uuid,
        requestingUserUuid,
      );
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
