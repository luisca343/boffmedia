import {
  Injectable,
  Inject,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MEMBER_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { IChatRepository } from '../repositories/interfaces/chat.repository.interface';
import { IMemberRepository } from '../repositories/interfaces/chat-member.repository.interface';
import { BlockService } from './block.service';
import { ChatDetails } from '../repositories/chatapp.repository';
import { Logger } from 'nestjs-pino';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';

/** Description that marks the one type-0 chat Gobierno announces in. */
export const MEGAFONIA_KEY = 'megafonia';
const MEGAFONIA_NAME = 'Megafon\u00eda';

export interface CreateChatRequest {
  player: string;
  users: string[];
  name: string;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly logger: Logger,

    @Inject(CHAT_REPOSITORY_TOKEN)
    private readonly chatRepository: IChatRepository,
    @Inject(CHAT_MEMBER_REPOSITORY_TOKEN)
    private readonly chatMemberRepository: IMemberRepository,
    private readonly blockService: BlockService,
  ) {}

  async createChat(createChatRequest: CreateChatRequest): Promise<number> {
    const { player, users, name } = createChatRequest;
    const chatUsers = new Set(users);
    chatUsers.add(player);
    const uuids = Array.from(chatUsers);

    // A new DM or group may not include anyone blocked either way with its
    // creator. Checked before the existing-DM lookup so a block also closes a
    // DM that already exists.
    if (uuids.length > 1) {
      await this.blockService.assertNotBlocked(player, uuids);
    }

    let chatName = name;
    let chatType = 1;

    if (uuids.length === 1) {
      // For single-user chats (like "Mensajes Guardados"), check if THIS user already has one
      const existingChats = await this.chatRepository.findUserChats(uuids[0]);
      const existingChat = existingChats.find(
        (chat) => chat.name === chatName && chat.type === 1,
      );
      if (existingChat) {
        this.logger.log(
          `User ${uuids[0]} already has a "${chatName}" chat (ID: ${existingChat.id})`,
        );
        return existingChat.id;
      }
      chatType = 1;
    } else if (uuids.length === 2) {
      uuids.sort();
      chatName = uuids.sort().join('_');
      chatType = 2;
      const existingChat = await this.chatRepository.findChatByName(chatName);
      if (existingChat) return existingChat.id;
    } else if (uuids.length > 2) {
      chatType = 3;
    }

    const newChat = await this.chatRepository.createChat({
      type: chatType,
      name: chatName,
      description: 'Chat',
    });

    for (const uuid of uuids) {
      // The creator of a group is its first admin; everyone else is a member.
      await this.chatMemberRepository.addChatMember(
        newChat.insertId,
        uuid,
        chatType === 3 && uuid === player ? 'admin' : 'member',
      );
    }

    this.logger.log(
      `Created new chat "${chatName}" (ID: ${newChat.insertId}) for user(s): ${uuids.join(', ')}`,
    );
    return newChat.insertId;
  }

  private megafoniaLookup: Promise<number> | null = null;

  /**
   * Id of the Megafonia chat (type 0, description 'megafonia'), created on the
   * first call. Concurrent first calls share one lookup so only one row exists.
   */
  async getOrCreateMegafoniaChat(): Promise<number> {
    if (!this.megafoniaLookup) {
      this.megafoniaLookup = this.resolveMegafoniaChat().finally(() => {
        this.megafoniaLookup = null;
      });
    }
    return this.megafoniaLookup;
  }

  private async resolveMegafoniaChat(): Promise<number> {
    const existing = await this.chatRepository.findChatByTypeAndDescription(
      0,
      MEGAFONIA_KEY,
    );
    if (existing) return existing.id;
    const created = await this.chatRepository.createChat({
      type: 0,
      name: MEGAFONIA_NAME,
      description: MEGAFONIA_KEY,
    });
    this.logger.log(`Created Megafonia chat (ID: ${created.insertId})`);
    return created.insertId;
  }

  async getChatById(chatId: number): Promise<ChatDetails> {
    const chat = await this.chatRepository.findChatById(chatId);
    if (!chat) throw new Error('Chat not found');
    return chat as unknown as ChatDetails;
  }

  async updateChat(
    chatId: number,
    chatData: { name?: string; description?: string; image?: string },
  ): Promise<ChatDetails> {
    const existingChat = await this.chatRepository.findChatById(chatId);
    if (!existingChat) throw new Error('Chat not found');
    await this.chatRepository.updateChat(chatId, chatData);
    return this.getChatById(chatId);
  }

  async deleteChat(chatId: number): Promise<void> {
    const existingChat = await this.chatRepository.findChatById(chatId);
    if (!existingChat) throw new Error('Chat not found');
    await this.chatRepository.deleteChat(chatId);
  }

  async validateChatExists(chatId: number): Promise<boolean> {
    const chat = await this.chatRepository.findChatById(chatId);
    return !!chat;
  }

  async validateUserInChat(chatId: number, uuid: string): Promise<boolean> {
    const membership = await this.chatMemberRepository.findUserInChat(
      chatId,
      uuid,
    );
    return !!membership;
  }

  /**
   * Read gate. 404 when the chat does not exist; type 0 (public room, no
   * member rows) is readable by anyone; every other type needs membership.
   */
  async assertCanRead(chatId: number, uuid: string) {
    const chat = await this.findChatOr404(chatId);
    if (chat.type === 0) return chat;
    await this.assertMember(chatId, uuid);
    return chat;
  }

  /**
   * Write gate. Same 404; type 0 refuses every client write (403), the rest
   * need membership.
   */
  async assertCanWrite(chatId: number, uuid: string) {
    const chat = await this.findChatOr404(chatId);
    if (chat.type === 0) {
      throw new ForbiddenException({
        message: `Chat ${chatId} is read-only for clients`,
        code: ApiErrorCode.CHAT_NOT_MEMBER,
        userMessage: 'No formas parte de este chat.',
      });
    }
    await this.assertMember(chatId, uuid);
    return chat;
  }

  private async findChatOr404(chatId: number) {
    const chat = await this.chatRepository.findChatById(chatId);
    if (!chat) {
      throw new NotFoundException({
        message: `Chat ${chatId} not found`,
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'Este chat no existe.',
      });
    }
    return chat;
  }

  private async assertMember(chatId: number, uuid: string): Promise<void> {
    if (!(await this.validateUserInChat(chatId, uuid))) {
      throw new ForbiddenException({
        message: 'User is not a member of this chat',
        code: ApiErrorCode.CHAT_NOT_MEMBER,
        userMessage: 'No formas parte de este chat.',
      });
    }
  }
}
