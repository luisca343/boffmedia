import { eq } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  rotomBidkeaPieces,
  rotomBidkeaSaved,
} from '@/_db/schema/SmartRotomBidkea';
import { BidkeaSavedRepository } from './saved.repository';

// Runs against a real MySQL (Docker). Written, NOT run, before migration 0037 is approved and
// applied: the harness replays the migration chain.
const PLAYER = '00000000-0000-4000-8000-0000000b1d04';

describeIntegration('BidkeaSavedRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: BidkeaSavedRepository;
  let pieceId: number;

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new BidkeaSavedRepository(db as never);
    await db
      .insert(rotomUsers)
      .values({ uuid: PLAYER, username: 'bidkea-saved-spec' })
      .onDuplicateKeyUpdate({ set: { username: 'bidkea-saved-spec' } });
    await db
      .insert(rotomBidkeaPieces)
      .values({
        slug: 'db-spec-saved',
        name: 'Pieza',
        description: 'Pieza de prueba',
        room: 'salon',
        price: 10,
        w: 1,
        h: 1,
        d: 1,
        skinId: 'ws:/db-spec-saved',
        skinType: 'block',
        code: 'DBSPEC-SAVED',
      })
      .onDuplicateKeyUpdate({ set: { active: true } });
    const [piece] = await db
      .select({ id: rotomBidkeaPieces.id })
      .from(rotomBidkeaPieces)
      .where(eq(rotomBidkeaPieces.slug, 'db-spec-saved'));
    pieceId = piece.id;
  });

  beforeEach(async () => {
    await db.delete(rotomBidkeaSaved).where(eq(rotomBidkeaSaved.uuid, PLAYER));
  });

  afterAll(async () => {
    await db.delete(rotomBidkeaSaved).where(eq(rotomBidkeaSaved.uuid, PLAYER));
    await teardownIntegration();
  });

  it('PK (uuid, piece_id): adding twice keeps one row', async () => {
    await repository.add(PLAYER, pieceId);
    await repository.add(PLAYER, pieceId);
    const rows = await db
      .select()
      .from(rotomBidkeaSaved)
      .where(eq(rotomBidkeaSaved.uuid, PLAYER));
    expect(rows).toHaveLength(1);
  });

  it('lists a piece taken off sale with active false, then removes it', async () => {
    await repository.add(PLAYER, pieceId);
    await db
      .update(rotomBidkeaPieces)
      .set({ active: false })
      .where(eq(rotomBidkeaPieces.id, pieceId));
    const list = await repository.listByUuid(PLAYER);
    expect(list).toHaveLength(1);
    expect(list[0].piece).toMatchObject({
      slug: 'db-spec-saved',
      active: false,
    });
    expect(list[0].savedAt).toBeInstanceOf(Date);
    await repository.remove(PLAYER, pieceId);
    await repository.remove(PLAYER, pieceId);
    expect(await repository.listByUuid(PLAYER)).toEqual([]);
  });
});
