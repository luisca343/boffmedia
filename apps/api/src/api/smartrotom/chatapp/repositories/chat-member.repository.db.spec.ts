import { readFileSync } from 'fs';
import { join } from 'path';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  rotomChatMembers,
  rotomChatMessages,
  rotomChats,
} from '@/_db/schema/SmartRotomChat';
import { ChatMemberRepository } from './chat-member.repository';

const U1 = '00000000-0000-4000-8000-0000000c0001';
const U2 = '00000000-0000-4000-8000-0000000c0002';
const U3 = '00000000-0000-4000-8000-0000000c0003';
const UUIDS = [U1, U2, U3];

describeIntegration('ChatMemberRepository roles (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: ChatMemberRepository;
  let chatIds: number[] = [];

  const newChat = async (type: number) => {
    const [res] = await db
      .insert(rotomChats)
      .values({ type, name: `chat-roles-${type}`, description: 'Chat' });
    chatIds.push(res.insertId);
    return res.insertId;
  };

  const say = (chatId: number, senderUUID: string) =>
    db
      .insert(rotomChatMessages)
      .values({ chatId, senderUUID, content: 'hola', type: 'text' });

  const roles = async (chatId: number) => {
    const rows = await db
      .select({ uuid: rotomChatMembers.uuid, role: rotomChatMembers.role })
      .from(rotomChatMembers)
      .where(eq(rotomChatMembers.chatId, chatId));
    return Object.fromEntries(rows.map((r) => [r.uuid, r.role]));
  };

  const clean = async () => {
    if (chatIds.length) {
      // Members and messages go with the chat (ON DELETE CASCADE).
      await db.delete(rotomChats).where(inArray(rotomChats.id, chatIds));
    }
    chatIds = [];
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new ChatMemberRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `chat-role-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'chat-role' } });
  });

  afterEach(clean);

  afterAll(async () => {
    await clean();
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('a new member defaults to member and can be added as admin', async () => {
    const chat = await newChat(3);
    await repository.addChatMember(chat, U1, 'admin');
    await repository.addChatMember(chat, U2);

    expect(await roles(chat)).toEqual({ [U1]: 'admin', [U2]: 'member' });
    expect(await repository.findUserInChat(chat, U1)).toMatchObject({
      uuid: U1,
      role: 'admin',
    });
    const members = await repository.findChatMembers(chat);
    expect(members.find((m) => m.uuid === U2)?.role).toBe('member');
  });

  it('countAdmins and setRole follow promotions and demotions', async () => {
    const chat = await newChat(3);
    await repository.addChatMember(chat, U1, 'admin');
    await repository.addChatMember(chat, U2);
    expect(await repository.countAdmins(chat)).toBe(1);

    await repository.setRole(chat, U2, 'admin');
    expect(await repository.countAdmins(chat)).toBe(2);

    await repository.setRole(chat, U1, 'member');
    expect(await repository.countAdmins(chat)).toBe(1);
    expect(await roles(chat)).toEqual({ [U1]: 'member', [U2]: 'admin' });
  });

  describe('migration backfill (the two UPDATEs of 0048, scoped to the fixtures)', () => {
    const statements = () => {
      const file = readFileSync(
        join(
          __dirname,
          '../../../../../drizzle/migrations/0048_chat_member_roles.sql',
        ),
        'utf8',
      );
      // [ALTER, backfill 1, backfill 2]; the ALTER is already applied by runMigrations.
      return file
        .split('--> statement-breakpoint')
        .slice(1)
        .map((s) => s.trim());
    };

    const runBackfill = async (ids: number[]) => {
      for (const stmt of statements()) {
        const scoped = stmt.replace(
          '`c`.`type` = 3',
          `\`c\`.\`type\` = 3 AND \`c\`.\`id\` IN (${ids.join(',')})`,
        );
        expect(scoped).not.toBe(stmt);
        await db.execute(sql.raw(scoped));
      }
    };

    it('earliest sender still a member becomes admin; groups without one make everyone admin; non-groups are untouched', async () => {
      // A: first sender U1 is a member -> only U1 admin.
      const a = await newChat(3);
      await db.insert(rotomChatMembers).values([
        { chatId: a, uuid: U1 },
        { chatId: a, uuid: U2 },
        { chatId: a, uuid: U3 },
      ]);
      await say(a, U1);
      await say(a, U2);

      // B: first sender U1 left the group -> everyone admin.
      const b = await newChat(3);
      await db.insert(rotomChatMembers).values([
        { chatId: b, uuid: U2 },
        { chatId: b, uuid: U3 },
      ]);
      await say(b, U1);
      await say(b, U2);

      // C: no messages -> everyone admin.
      const c = await newChat(3);
      await db.insert(rotomChatMembers).values([
        { chatId: c, uuid: U1 },
        { chatId: c, uuid: U3 },
      ]);

      // D: a DM whose first sender is a member -> stays member.
      const d = await newChat(2);
      await db.insert(rotomChatMembers).values([
        { chatId: d, uuid: U1 },
        { chatId: d, uuid: U2 },
      ]);
      await say(d, U1);

      await runBackfill([a, b, c, d]);

      expect(await roles(a)).toEqual({
        [U1]: 'admin',
        [U2]: 'member',
        [U3]: 'member',
      });
      expect(await roles(b)).toEqual({ [U2]: 'admin', [U3]: 'admin' });
      expect(await roles(c)).toEqual({ [U1]: 'admin', [U3]: 'admin' });
      expect(await roles(d)).toEqual({ [U1]: 'member', [U2]: 'member' });

      // Running it again changes nothing.
      await runBackfill([a, b, c, d]);
      expect(await roles(a)).toEqual({
        [U1]: 'admin',
        [U2]: 'member',
        [U3]: 'member',
      });
      const admins = await db
        .select({ uuid: rotomChatMembers.uuid })
        .from(rotomChatMembers)
        .where(
          and(
            inArray(rotomChatMembers.chatId, [b, c]),
            eq(rotomChatMembers.role, 'admin'),
          ),
        );
      expect(admins).toHaveLength(4);
    });
  });
});
