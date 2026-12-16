import { ChatMessage as ChatMessageEntity } from '../../entities/chat.entity';

/** A stored message row: the entity with its sender always present. */
export type ChatMessage = Omit<ChatMessageEntity, 'uuid'> & { uuid: string };

export interface IMessageRepository {
  findChatMessages(chatId: number, limit?: number): Promise<ChatMessage[]>;
  findChatMessagesAscending(
    chatId: number,
    limit?: number,
    before?: number,
  ): Promise<ChatMessage[]>;
  createMessage(messageData: {
    chatId: number;
    content: string;
    senderUUID: string;
    type: string;
    replyToId?: number | null;
  }): Promise<{ insertId: number }>;
  findMessageById(messageId: number): Promise<ChatMessage | null>;
  /**
   * The `money` card `senderUuid` already posted in this chat under that server
   * idempotency key, or null. The key is only ever [A-Za-z0-9_-].
   */
  findMoneyMessageByKey(
    chatId: number,
    senderUuid: string,
    idempotencyKey: string,
  ): Promise<ChatMessage | null>;
  updateMessage(messageId: number, content: string): Promise<void>;
  deleteMessage(messageId: number): Promise<void>;
  markMessageAsRead(
    messageId: number,
    uuid: string,
  ): Promise<{ insertId: number }>;
  markMessagesAsRead(messageIds: number[], uuid: string): Promise<void>;
  findUnreadMessageIds(chatId: number, uuid: string): Promise<number[]>;
  countUnreadMessages(chatId: number, uuid: string): Promise<number>;
  findMessageReads(messageId: number): Promise<{ uuid: string }[]>;
  findMessageChatId(messageId: number): Promise<number | null>;
  hasRead(messageId: number, uuid: string): Promise<boolean>;
  findReadsForMessages(
    messageIds: number[],
  ): Promise<{ messageId: number; uuid: string }[]>;
  findReactionsForMessages(
    messageIds: number[],
  ): Promise<{ messageId: number; uuid: string; emoji: string }[]>;
  hasReaction(messageId: number, uuid: string, emoji: string): Promise<boolean>;
  addReaction(messageId: number, uuid: string, emoji: string): Promise<void>;
  removeReaction(messageId: number, uuid: string, emoji: string): Promise<void>;
}
