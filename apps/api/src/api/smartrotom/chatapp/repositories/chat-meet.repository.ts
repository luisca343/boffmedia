import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { MeetAnswer, rotomChatMeetAnswers } from '@/_db/schema/SmartRotomChat';

export interface MeetAnswerRow {
  messageId: number;
  uuid: string;
  answer: MeetAnswer;
}

@Injectable()
export class ChatMeetRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  /** One answer per player and message: a second answer replaces the first. */
  async upsertAnswer(
    messageId: number,
    uuid: string,
    answer: MeetAnswer,
  ): Promise<void> {
    await this.db
      .insert(rotomChatMeetAnswers)
      .values({ messageId, uuid, answer })
      .onDuplicateKeyUpdate({ set: { answer } });
  }

  async deleteAnswer(messageId: number, uuid: string): Promise<void> {
    await this.db
      .delete(rotomChatMeetAnswers)
      .where(
        and(
          eq(rotomChatMeetAnswers.messageId, messageId),
          eq(rotomChatMeetAnswers.uuid, uuid),
        ),
      );
  }

  /** Every answer of the given messages, in one query. */
  async findAnswersForMessages(messageIds: number[]): Promise<MeetAnswerRow[]> {
    if (messageIds.length === 0) return [];
    return this.db
      .select({
        messageId: rotomChatMeetAnswers.messageId,
        uuid: rotomChatMeetAnswers.uuid,
        answer: rotomChatMeetAnswers.answer,
      })
      .from(rotomChatMeetAnswers)
      .where(inArray(rotomChatMeetAnswers.messageId, messageIds));
  }
}
