import { eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { rotomChats, rotomChatMessages } from '@/_db/schema/SmartRotomChat';
import {
  boffMediaContentModeration,
  REPORTABLE_CONTENT,
} from '@/_db/schema/BoffMediaModeration';
import { ChatMessageRepository } from './chat-message.repository';

const U1 = '00000000-0000-4000-8000-0000000c0001';
const U2 = '00000000-0000-4000-8000-0000000c0002';
const UUIDS = [U1, U2];

describeIntegration('ChatMessageRepository reply and edit (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: ChatMessageRepository;
  let chatA: number;
  let chatB: number;

  const send = async (
    chatId: number,
    sender: string,
    content: string,
    extra: { replyToId?: number; type?: string } = {},
  ) => {
    const { insertId } = await repository.createMessage({
      chatId,
      content,
      senderUUID: sender,
      type: extra.type ?? 'text',
      replyToId: extra.replyToId,
    });
    return insertId;
  };

  const cleanChats = async () => {
    // Messages go with the chats (cascade); the dangling-pointer test relies on
    // there being no FK between messages, so clear explicitly first.
    await db
      .delete(rotomChats)
      .where(inArray(rotomChats.name, ['chat-fx-a', 'chat-fx-b']));
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new ChatMessageRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `chat-fx-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'chat-fx' } });
  });

  beforeEach(async () => {
    await cleanChats();
    const [a] = await db
      .insert(rotomChats)
      .values({ type: 3, name: 'chat-fx-a', description: '' });
    const [b] = await db
      .insert(rotomChats)
      .values({ type: 3, name: 'chat-fx-b', description: '' });
    chatA = a.insertId;
    chatB = b.insertId;
  });

  afterAll(async () => {
    await cleanChats();
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('a plain message has no quote and was never edited', async () => {
    const id = await send(chatA, U1, 'hello');
    const row = await repository.findMessageById(id);
    expect(row?.replyTo).toBeNull();
    expect(row?.editedAt).toBeNull();
  });

  it('a reply joins the original author, type and content', async () => {
    const original = await send(chatA, U1, 'the original');
    const reply = await send(chatA, U2, 'agreed', { replyToId: original });

    const row = await repository.findMessageById(reply);

    expect(row?.replyTo).toEqual({
      id: original,
      senderUuid: U1,
      type: 'text',
      excerpt: 'the original',
    });
  });

  it('cuts the quoted excerpt to 300 characters', async () => {
    const original = await send(chatA, U1, 'x'.repeat(500));
    const reply = await send(chatA, U2, 'long', { replyToId: original });

    const row = await repository.findMessageById(reply);

    expect(row?.replyTo?.excerpt).toHaveLength(300);
  });

  it('a deleted original reads {id, deleted:true}, not null', async () => {
    const original = await send(chatA, U1, 'soon gone');
    const reply = await send(chatA, U2, 'agreed', { replyToId: original });
    await repository.deleteMessage(original);

    const row = await repository.findMessageById(reply);

    expect(row?.replyTo).toEqual({ id: original, deleted: true });
  });

  it('never joins an original that sits in another chat', async () => {
    const foreign = await send(chatB, U1, 'secret of chat B');
    const reply = await send(chatA, U2, 'forged pointer', {
      replyToId: foreign,
    });

    const row = await repository.findMessageById(reply);

    expect(row?.replyTo).toEqual({ id: foreign, deleted: true });
  });

  it('updateMessage sets edited_at and the new content', async () => {
    const id = await send(chatA, U1, 'typo');

    await repository.updateMessage(id, 'fixed');

    const row = await repository.findMessageById(id);
    expect(row?.content).toBe('fixed');
    expect(row?.editedAt).toBeInstanceOf(Date);
    const [raw] = await db
      .select({ editedAt: rotomChatMessages.editedAt })
      .from(rotomChatMessages)
      .where(eq(rotomChatMessages.id, id));
    expect(raw.editedAt).not.toBeNull();
  });

  it('the history page and the last-50 list both carry replyTo and editedAt', async () => {
    const original = await send(chatA, U1, 'first');
    const reply = await send(chatA, U2, 'second', { replyToId: original });
    await repository.updateMessage(reply, 'second, fixed');

    const page = await repository.findChatMessagesAscending(chatA, 50);
    const recent = await repository.findChatMessages(chatA, 50);

    for (const rows of [page, recent]) {
      const row = rows.find((r) => r.id === reply)!;
      expect(row.replyTo).toMatchObject({ id: original, excerpt: 'first' });
      expect(row.editedAt).toBeInstanceOf(Date);
      const plain = rows.find((r) => r.id === original)!;
      expect(plain.replyTo).toBeNull();
      expect(plain.editedAt).toBeNull();
    }
  });
  describe('moderator hide (ledger)', () => {
    const hide = (messageId: number) =>
      db.insert(boffMediaContentModeration).values({
        contentType: REPORTABLE_CONTENT.CHAT_MESSAGE,
        contentId: String(messageId),
        hiddenAt: new Date(),
        hiddenReason: 'chat-fx test',
      });

    afterEach(async () => {
      await db
        .delete(boffMediaContentModeration)
        .where(
          eq(
            boffMediaContentModeration.contentType,
            REPORTABLE_CONTENT.CHAT_MESSAGE,
          ),
        );
    });

    it('a hidden message is absent from the last-50 list and the history page', async () => {
      const keep = await send(chatA, U1, 'visible');
      const gone = await send(chatA, U1, 'hidden by a moderator');
      await hide(gone);

      const recent = await repository.findChatMessages(chatA, 50);
      const page = await repository.findChatMessagesAscending(chatA, 50);
      const older = await repository.findChatMessagesAscending(
        chatA,
        50,
        gone + 1,
      );

      for (const rows of [recent, page, older]) {
        expect(rows.map((r) => r.id)).toEqual([keep]);
      }
    });

    it('a hidden message does not count as unread nor appear in the unread ids', async () => {
      await send(chatA, U1, 'visible');
      const gone = await send(chatA, U1, 'hidden by a moderator');
      await hide(gone);

      expect(await repository.countUnreadMessages(chatA, U2)).toBe(1);
      const ids = await repository.findUnreadMessageIds(chatA, U2);
      expect(ids).toHaveLength(1);
      expect(ids).not.toContain(gone);
    });

    it('findMessageById still returns it, so a report can be filed or reviewed', async () => {
      const gone = await send(chatA, U1, 'hidden by a moderator');
      await hide(gone);

      expect((await repository.findMessageById(gone))?.id).toBe(gone);
    });
  });
});
