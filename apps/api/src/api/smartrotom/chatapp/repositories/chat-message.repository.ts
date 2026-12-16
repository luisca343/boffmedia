import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { eq, desc, and, inArray, ne, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomChatMessages,
  rotomChatMessageReads,
  rotomChatMessageReactions,
} from '@/_db/schema/SmartRotomChat';
import { notHidden } from '@api/boffmedia/moderation/content-registry';
import { ChatMessage } from './interfaces/chat-message.repository.interface';

/** Longest slice of the original shown in a reply's quote. */
const REPLY_EXCERPT_LENGTH = 300;

// The quoted original, joined from the same table. It must sit in the same chat
// as the reply, so a forged pointer can never leak another chat's text.
const replyOriginal = alias(rotomChatMessages, 'rcm_reply');

// Columns of one message row plus its quoted original. replyOriginalId is null
// when the original is gone; replyToId stays set, which is how a deleted
// original is told apart from a message that never was a reply.
const messageColumns = {
  id: rotomChatMessages.id,
  content: rotomChatMessages.content,
  createdAt: rotomChatMessages.createdAt,
  uuid: rotomChatMessages.senderUUID,
  type: rotomChatMessages.type,
  editedAt: rotomChatMessages.editedAt,
  replyToId: rotomChatMessages.replyToId,
  replyOriginalId: replyOriginal.id,
  replyOriginalSender: replyOriginal.senderUUID,
  replyOriginalType: replyOriginal.type,
  replyOriginalExcerpt: sql<
    string | null
  >`left(${replyOriginal.content}, ${REPLY_EXCERPT_LENGTH})`,
};

type MessageRow = {
  id: number;
  content: string;
  createdAt: Date;
  uuid: string;
  type: string | null;
  editedAt: Date | null;
  replyToId: number | null;
  replyOriginalId: number | null;
  replyOriginalSender: string | null;
  replyOriginalType: string | null;
  replyOriginalExcerpt: string | null;
};

const replyJoin = and(
  eq(replyOriginal.id, rotomChatMessages.replyToId),
  eq(replyOriginal.chatId, rotomChatMessages.chatId),
);

function toChatMessage(row: MessageRow): ChatMessage {
  let replyTo: ChatMessage['replyTo'] = null;
  if (row.replyToId !== null) {
    replyTo =
      row.replyOriginalId === null
        ? { id: row.replyToId, deleted: true }
        : {
            id: row.replyOriginalId,
            senderUuid: row.replyOriginalSender ?? undefined,
            type: row.replyOriginalType,
            excerpt: row.replyOriginalExcerpt ?? '',
          };
  }
  return {
    id: row.id,
    content: row.content,
    createdAt: row.createdAt,
    uuid: row.uuid,
    type: row.type,
    editedAt: row.editedAt,
    replyTo,
  };
}

@Injectable()
export class ChatMessageRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  async findChatMessages(
    chatId: number,
    limit: number = 50,
  ): Promise<ChatMessage[]> {
    const rows = await this.db
      .select(messageColumns)
      .from(rotomChatMessages)
      .leftJoin(replyOriginal, replyJoin)
      .where(
        and(
          eq(rotomChatMessages.chatId, chatId),
          notHidden(rotomChatMessages.id),
        ),
      )
      .orderBy(desc(rotomChatMessages.createdAt))
      .limit(limit);
    return rows.map(toChatMessage);
  }

  async findChatMessagesAscending(
    chatId: number,
    limit: number = 50,
    before?: number,
  ): Promise<ChatMessage[]> {
    // Keyset pagination: load messages with id < before (or all if before is omitted),
    // in descending order for efficiency, then reverse in JS to match the ascending contract.
    // Hard limit: 100 messages per page.
    const actualLimit = Math.min(Math.max(1, limit), 100);
    const query = this.db
      .select(messageColumns)
      .from(rotomChatMessages)
      .leftJoin(replyOriginal, replyJoin)
      .where(
        before
          ? and(
              eq(rotomChatMessages.chatId, chatId),
              notHidden(rotomChatMessages.id),
              sql`${rotomChatMessages.id} < ${before}`,
            )
          : and(
              eq(rotomChatMessages.chatId, chatId),
              notHidden(rotomChatMessages.id),
            ),
      )
      .orderBy(desc(rotomChatMessages.id))
      .limit(actualLimit);

    const results = await query;
    // Reverse to match ascending order (caller expects newest messages last).
    return results.map(toChatMessage).reverse();
  }

  async createMessage(messageData: {
    chatId: number;
    content: string;
    senderUUID: string;
    type: string;
    replyToId?: number | null;
  }): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomChatMessages).values({
      ...messageData,
      replyToId: messageData.replyToId ?? null,
      createdAt: new Date(),
    });
    return { insertId: result[0].insertId };
  }

  async findMessageById(messageId: number): Promise<ChatMessage | null> {
    const result = await this.db
      .select(messageColumns)
      .from(rotomChatMessages)
      .leftJoin(replyOriginal, replyJoin)
      .where(eq(rotomChatMessages.id, messageId))
      .limit(1);
    return result[0] ? toChatMessage(result[0]) : null;
  }

  async findMoneyMessageByKey(
    chatId: number,
    senderUuid: string,
    idempotencyKey: string,
  ): Promise<ChatMessage | null> {
    // The card JSON is written by the server with no spaces; `_` is a LIKE wildcard, so escape it.
    const needle = `%"idempotencyKey":"${idempotencyKey.replace(/[\\%_]/g, '\\$&')}"%`;
    const result = await this.db
      .select(messageColumns)
      .from(rotomChatMessages)
      .leftJoin(replyOriginal, replyJoin)
      .where(
        and(
          eq(rotomChatMessages.chatId, chatId),
          eq(rotomChatMessages.type, 'money'),
          eq(rotomChatMessages.senderUUID, senderUuid),
          sql`${rotomChatMessages.content} like ${needle}`,
        ),
      )
      .limit(1);
    return result[0] ? toChatMessage(result[0]) : null;
  }

  async updateMessage(messageId: number, content: string): Promise<void> {
    await this.db
      .update(rotomChatMessages)
      .set({ content, editedAt: new Date() })
      .where(eq(rotomChatMessages.id, messageId));
  }

  async deleteMessage(messageId: number): Promise<void> {
    await this.db
      .delete(rotomChatMessages)
      .where(eq(rotomChatMessages.id, messageId));
  }

  async markMessageAsRead(
    messageId: number,
    uuid: string,
  ): Promise<{ insertId: number }> {
    const result = await this.db
      .insert(rotomChatMessageReads)
      .values({ messageId, uuid })
      .onDuplicateKeyUpdate({ set: { uuid } });
    return { insertId: result[0].insertId };
  }

  async markMessagesAsRead(messageIds: number[], uuid: string): Promise<void> {
    if (messageIds.length === 0) return;
    await this.db
      .insert(rotomChatMessageReads)
      .values(messageIds.map((messageId) => ({ messageId, uuid })))
      .onDuplicateKeyUpdate({ set: { uuid } });
  }

  /** Ids of every message in the chat the user has not read; excludes their own. */
  async findUnreadMessageIds(chatId: number, uuid: string): Promise<number[]> {
    const rows = await this.db
      .select({ id: rotomChatMessages.id })
      .from(rotomChatMessages)
      .leftJoin(
        rotomChatMessageReads,
        and(
          eq(rotomChatMessageReads.messageId, rotomChatMessages.id),
          eq(rotomChatMessageReads.uuid, uuid),
        ),
      )
      .where(
        and(
          eq(rotomChatMessages.chatId, chatId),
          ne(rotomChatMessages.senderUUID, uuid),
          isNull(rotomChatMessageReads.messageId),
          notHidden(rotomChatMessages.id),
        ),
      );
    return rows.map((r) => r.id);
  }

  /** Same predicate as findUnreadMessageIds, counted over the chat's full history. */
  async countUnreadMessages(chatId: number, uuid: string): Promise<number> {
    const rows = await this.db
      .select({ total: sql<number>`count(*)` })
      .from(rotomChatMessages)
      .leftJoin(
        rotomChatMessageReads,
        and(
          eq(rotomChatMessageReads.messageId, rotomChatMessages.id),
          eq(rotomChatMessageReads.uuid, uuid),
        ),
      )
      .where(
        and(
          eq(rotomChatMessages.chatId, chatId),
          ne(rotomChatMessages.senderUUID, uuid),
          isNull(rotomChatMessageReads.messageId),
          notHidden(rotomChatMessages.id),
        ),
      );
    return Number(rows[0]?.total ?? 0);
  }

  async findMessageReads(messageId: number): Promise<{ uuid: string }[]> {
    return this.db
      .select({ uuid: rotomChatMessageReads.uuid })
      .from(rotomChatMessageReads)
      .where(eq(rotomChatMessageReads.messageId, messageId));
  }

  async findMessageChatId(messageId: number): Promise<number | null> {
    const rows = await this.db
      .select({ chatId: rotomChatMessages.chatId })
      .from(rotomChatMessages)
      .where(eq(rotomChatMessages.id, messageId))
      .limit(1);
    return rows[0]?.chatId ?? null;
  }

  async hasRead(messageId: number, uuid: string): Promise<boolean> {
    const rows = await this.db
      .select({ uuid: rotomChatMessageReads.uuid })
      .from(rotomChatMessageReads)
      .where(
        and(
          eq(rotomChatMessageReads.messageId, messageId),
          eq(rotomChatMessageReads.uuid, uuid),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async findReadsForMessages(
    messageIds: number[],
  ): Promise<{ messageId: number; uuid: string }[]> {
    if (messageIds.length === 0) return [];
    return this.db
      .select({
        messageId: rotomChatMessageReads.messageId,
        uuid: rotomChatMessageReads.uuid,
      })
      .from(rotomChatMessageReads)
      .where(inArray(rotomChatMessageReads.messageId, messageIds));
  }

  async findReactionsForMessages(
    messageIds: number[],
  ): Promise<{ messageId: number; uuid: string; emoji: string }[]> {
    if (messageIds.length === 0) return [];
    return this.db
      .select({
        messageId: rotomChatMessageReactions.messageId,
        uuid: rotomChatMessageReactions.uuid,
        emoji: rotomChatMessageReactions.emoji,
      })
      .from(rotomChatMessageReactions)
      .where(inArray(rotomChatMessageReactions.messageId, messageIds));
  }

  async hasReaction(
    messageId: number,
    uuid: string,
    emoji: string,
  ): Promise<boolean> {
    const rows = await this.db
      .select({ emoji: rotomChatMessageReactions.emoji })
      .from(rotomChatMessageReactions)
      .where(
        and(
          eq(rotomChatMessageReactions.messageId, messageId),
          eq(rotomChatMessageReactions.uuid, uuid),
          eq(rotomChatMessageReactions.emoji, emoji),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async addReaction(
    messageId: number,
    uuid: string,
    emoji: string,
  ): Promise<void> {
    await this.db
      .insert(rotomChatMessageReactions)
      .values({ messageId, uuid, emoji });
  }

  async removeReaction(
    messageId: number,
    uuid: string,
    emoji: string,
  ): Promise<void> {
    await this.db
      .delete(rotomChatMessageReactions)
      .where(
        and(
          eq(rotomChatMessageReactions.messageId, messageId),
          eq(rotomChatMessageReactions.uuid, uuid),
          eq(rotomChatMessageReactions.emoji, emoji),
        ),
      );
  }
}
