import { and, eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  rotomChatMeetAnswers,
  rotomChatMessages,
  rotomChats,
} from '@/_db/schema/SmartRotomChat';
import { ChatMeetRepository } from './chat-meet.repository';

const U1 = '00000000-0000-4000-8000-0000000c0001';
const U2 = '00000000-0000-4000-8000-0000000c0002';
const UUIDS = [U1, U2];

describeIntegration('ChatMeetRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: ChatMeetRepository;
  let chatId: number;
  let messageA: number;
  let messageB: number;

  const answersOf = (messageId: number) =>
    db
      .select()
      .from(rotomChatMeetAnswers)
      .where(eq(rotomChatMeetAnswers.messageId, messageId));

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new ChatMeetRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `chat-meet-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'chat-meet' } });
    const chat = await db
      .insert(rotomChats)
      .values({ name: 'meet-db-spec', type: 3, description: 'meet-db-spec' });
    chatId = chat[0].insertId;
    const first = await db
      .insert(rotomChatMessages)
      .values({ chatId, senderUUID: U1, content: '{}', type: 'meet' });
    const second = await db
      .insert(rotomChatMessages)
      .values({ chatId, senderUUID: U1, content: '{}', type: 'meet' });
    messageA = first[0].insertId;
    messageB = second[0].insertId;
  });

  afterAll(async () => {
    // Messages cascade to their answers.
    await db
      .delete(rotomChatMessages)
      .where(eq(rotomChatMessages.chatId, chatId));
    await db.delete(rotomChats).where(eq(rotomChats.id, chatId));
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('keeps one answer per player and message, and switching replaces it', async () => {
    await repository.upsertAnswer(messageA, U1, 'yes');
    await repository.upsertAnswer(messageA, U1, 'yes');
    expect(await answersOf(messageA)).toHaveLength(1);

    await repository.upsertAnswer(messageA, U1, 'no');
    const rows = await answersOf(messageA);
    expect(rows).toHaveLength(1);
    expect(rows[0].answer).toBe('no');
  });

  it('deleteAnswer clears one player and is a no-op when there is none', async () => {
    await repository.upsertAnswer(messageA, U1, 'yes');
    await repository.upsertAnswer(messageA, U2, 'no');

    await repository.deleteAnswer(messageA, U1);
    await repository.deleteAnswer(messageA, U1);

    const rows = await answersOf(messageA);
    expect(rows.map((r) => r.uuid)).toEqual([U2]);
    await repository.deleteAnswer(messageA, U2);
  });

  it('findAnswersForMessages reads several messages in one go', async () => {
    await repository.upsertAnswer(messageA, U1, 'yes');
    await repository.upsertAnswer(messageB, U2, 'no');

    const rows = await repository.findAnswersForMessages([messageA, messageB]);
    expect(rows).toEqual(
      expect.arrayContaining([
        { messageId: messageA, uuid: U1, answer: 'yes' },
        { messageId: messageB, uuid: U2, answer: 'no' },
      ]),
    );
    expect(await repository.findAnswersForMessages([])).toEqual([]);
    await repository.deleteAnswer(messageA, U1);
    await repository.deleteAnswer(messageB, U2);
  });

  it('deleting the message cascades to its answers', async () => {
    await repository.upsertAnswer(messageB, U1, 'yes');
    await db
      .delete(rotomChatMessages)
      .where(eq(rotomChatMessages.id, messageB));

    expect(await answersOf(messageB)).toEqual([]);
    expect(
      await db
        .select()
        .from(rotomChatMeetAnswers)
        .where(
          and(
            eq(rotomChatMeetAnswers.messageId, messageB),
            eq(rotomChatMeetAnswers.uuid, U1),
          ),
        ),
    ).toEqual([]);
  });
});
