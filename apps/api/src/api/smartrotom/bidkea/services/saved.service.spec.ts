import { NotFoundError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { BidkeaSavedService } from './saved.service';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';
import type {
  IBidkeaSavedRepository,
  SavedRow,
} from '../repositories/interfaces/saved.repository.interface';

const PLAYER = '00000000-0000-4000-8000-0000000b1d02';

const piece = (id: number, slug: string, active = true): PieceRow => ({
  id,
  slug,
  name: slug.toUpperCase(),
  description: 'd',
  room: 'salon',
  price: id * 100,
  w: 1,
  h: 1,
  d: 1,
  skinId: `ws:/${slug}`,
  skinType: 'block',
  code: `ART-${id}`,
  sortOrder: id,
  active,
});

class FakePieces implements IBidkeaPiecesRepository {
  constructor(public rows: PieceRow[]) {}
  findActive = async () => this.rows.filter((r) => r.active);
  findBySlugs = async (slugs: string[]) =>
    this.rows.filter((r) => slugs.includes(r.slug));
  findByIds = async (ids: number[]) =>
    this.rows.filter((r) => ids.includes(r.id));
  findAll = async () => this.rows;
  upsertBySlug = async () => undefined;
  deactivateMissing = async () => [];
}

/** Mirrors the table: PK (uuid, piece_id), the join reads the piece as it is now. */
class FakeSaved implements IBidkeaSavedRepository {
  rows: { uuid: string; pieceId: number; savedAt: Date }[] = [];
  private clock = 0;
  constructor(private readonly pieces: FakePieces) {}
  async add(uuid: string, pieceId: number) {
    if (this.rows.some((r) => r.uuid === uuid && r.pieceId === pieceId)) return;
    this.rows.push({ uuid, pieceId, savedAt: new Date(++this.clock * 1000) });
  }
  async remove(uuid: string, pieceId: number) {
    this.rows = this.rows.filter(
      (r) => !(r.uuid === uuid && r.pieceId === pieceId),
    );
  }
  async listByUuid(uuid: string): Promise<SavedRow[]> {
    return this.rows
      .filter((r) => r.uuid === uuid)
      .sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime())
      .map((r) => ({
        piece: this.pieces.rows.find((p) => p.id === r.pieceId)!,
        savedAt: r.savedAt,
      }));
  }
}

describe('BidkeaSavedService', () => {
  let pieces: FakePieces;
  let saved: FakeSaved;
  let service: BidkeaSavedService;

  beforeEach(() => {
    pieces = new FakePieces([piece(1, 'piano'), piece(2, 'sofa')]);
    saved = new FakeSaved(pieces);
    service = new BidkeaSavedService(saved, pieces);
  });

  it('saving twice keeps one row and removing twice leaves none', async () => {
    await service.save(PLAYER, 'piano');
    await service.save(PLAYER, 'piano');
    expect(saved.rows).toHaveLength(1);
    await service.unsave(PLAYER, 'piano');
    await service.unsave(PLAYER, 'piano');
    expect(saved.rows).toHaveLength(0);
  });

  it('lists newest first with live prices and no skin id', async () => {
    await service.save(PLAYER, 'piano');
    await service.save(PLAYER, 'sofa');
    pieces.rows[0].price = 999;
    const list = await service.list(PLAYER);
    expect(list.map((p) => p.slug)).toEqual(['sofa', 'piano']);
    expect(list[1]).toMatchObject({ price: 999, active: true });
    expect(list[1]).not.toHaveProperty('skinId');
    expect(typeof list[0].savedAt).toBe('string');
  });

  it('keeps a piece taken off sale on the list, dimmed, until the player removes it', async () => {
    await service.save(PLAYER, 'piano');
    pieces.rows[0].active = false;
    expect(await service.list(PLAYER)).toEqual([
      expect.objectContaining({ slug: 'piano', active: false }),
    ]);
    await service.unsave(PLAYER, 'piano');
    expect(await service.list(PLAYER)).toEqual([]);
  });

  it('refuses to save an unknown piece or one off sale', async () => {
    pieces.rows[1].active = false;
    for (const slug of ['nope', 'sofa']) {
      await expect(service.save(PLAYER, slug)).rejects.toMatchObject({
        constructor: NotFoundError,
        code: ApiErrorCode.BIDKEA_PIECE_UNAVAILABLE,
      });
    }
    expect(saved.rows).toHaveLength(0);
  });

  it('removing an unknown slug is a no-op', async () => {
    await expect(service.unsave(PLAYER, 'nope')).resolves.toBeUndefined();
  });

  it('keeps each player list apart', async () => {
    await service.save(PLAYER, 'piano');
    expect(await service.list('00000000-0000-4000-8000-0000000b1d03')).toEqual(
      [],
    );
  });
});
