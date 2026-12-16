import type { MeetAnswer } from '@/_db/schema/SmartRotomChat';
import type { MeetAnswerRow } from '../chat-meet.repository';

export interface IMeetRepository {
  upsertAnswer(
    messageId: number,
    uuid: string,
    answer: MeetAnswer,
  ): Promise<void>;
  deleteAnswer(messageId: number, uuid: string): Promise<void>;
  findAnswersForMessages(messageIds: number[]): Promise<MeetAnswerRow[]>;
}
