import { inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { rotomChatBlocks } from '@/_db/schema/SmartRotomChat';
import { ChatBlockRepository } from './chat-block.repository';

const U1 = '00000000-0000-4000-8000-0000000b0001';
const U2 = '00000000-0000-4000-8000-0000000b0002';
const U3 = '00000000-0000-4000-8000-0000000b0003';
const UUIDS = [U1, U2, U3];

describeIntegration('ChatBlockRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: ChatBlockRepository;

  const cleanBlocks = () =>
    db
      .delete(rotomChatBlocks)
      .where(inArray(rotomChatBlocks.blockerUuid, UUIDS));

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new ChatBlockRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `chat-blk-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'chat-blk' } });
  });

  beforeEach(cleanBlocks);

  afterAll(async () => {
    await cleanBlocks();
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('putBlock is idempotent and the list carries the username', async () => {
    await repository.putBlock(U1, U2);
    await repository.putBlock(U1, U2);

    const rows = await repository.findBlockedBy(U1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ uuid: U2, username: 'chat-blk-1' });
    expect(await repository.findBlockedBy(U2)).toEqual([]);
  });

  it('deleteBlock removes it and is a no-op when there is none', async () => {
    await repository.putBlock(U1, U2);
    await repository.deleteBlock(U1, U2);
    await repository.deleteBlock(U1, U2);
    expect(await repository.findBlockedBy(U1)).toEqual([]);
  });

  it('isBlockedEitherWay reads both directions and nothing else', async () => {
    await repository.putBlock(U1, U2);

    expect(await repository.isBlockedEitherWay(U1, U2)).toBe(true);
    expect(await repository.isBlockedEitherWay(U2, U1)).toBe(true);
    expect(await repository.isBlockedEitherWay(U1, U3)).toBe(false);
    expect(await repository.isAnyBlockedEitherWay(U2, [U3, U1])).toBe(true);
    expect(await repository.isAnyBlockedEitherWay(U3, [U1, U2])).toBe(false);
    expect(await repository.isAnyBlockedEitherWay(U3, [])).toBe(false);
  });

  it('deleting a player removes the blocks they gave and received', async () => {
    await repository.putBlock(U1, U2);
    await repository.putBlock(U3, U1);

    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, [U1]));

    expect(await repository.isBlockedEitherWay(U1, U2)).toBe(false);
    expect(await repository.isBlockedEitherWay(U3, U1)).toBe(false);
    await db
      .insert(rotomUsers)
      .values({ uuid: U1, username: 'chat-blk-0' })
      .onDuplicateKeyUpdate({ set: { username: 'chat-blk-0' } });
  });
});
