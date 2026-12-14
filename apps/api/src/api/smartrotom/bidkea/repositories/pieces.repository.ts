import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, notInArray } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomBidkeaPieces } from '@/_db/schema/SmartRotomBidkea';
import {
  IBidkeaPiecesRepository,
  PieceRow,
  PieceUpsert,
} from './interfaces/pieces.repository.interface';

/** The stored piece columns, as `PieceRow`. Shared with the saved repository's join. */
export const PIECE_COLUMNS = {
  id: rotomBidkeaPieces.id,
  slug: rotomBidkeaPieces.slug,
  name: rotomBidkeaPieces.name,
  description: rotomBidkeaPieces.description,
  room: rotomBidkeaPieces.room,
  price: rotomBidkeaPieces.price,
  w: rotomBidkeaPieces.w,
  h: rotomBidkeaPieces.h,
  d: rotomBidkeaPieces.d,
  skinId: rotomBidkeaPieces.skinId,
  skinType: rotomBidkeaPieces.skinType,
  code: rotomBidkeaPieces.code,
  sortOrder: rotomBidkeaPieces.sortOrder,
  active: rotomBidkeaPieces.active,
};

@Injectable()
export class BidkeaPiecesRepository implements IBidkeaPiecesRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  findActive(): Promise<PieceRow[]> {
    return this.db
      .select(PIECE_COLUMNS)
      .from(rotomBidkeaPieces)
      .where(eq(rotomBidkeaPieces.active, true))
      .orderBy(asc(rotomBidkeaPieces.sortOrder), asc(rotomBidkeaPieces.id));
  }

  async findBySlugs(slugs: string[]): Promise<PieceRow[]> {
    if (slugs.length === 0) return [];
    return this.db
      .select(PIECE_COLUMNS)
      .from(rotomBidkeaPieces)
      .where(inArray(rotomBidkeaPieces.slug, slugs));
  }

  async findByIds(ids: number[]): Promise<PieceRow[]> {
    if (ids.length === 0) return [];
    return this.db
      .select(PIECE_COLUMNS)
      .from(rotomBidkeaPieces)
      .where(inArray(rotomBidkeaPieces.id, ids));
  }

  findAll(): Promise<PieceRow[]> {
    return this.db.select(PIECE_COLUMNS).from(rotomBidkeaPieces);
  }

  async upsertBySlug(piece: PieceUpsert): Promise<void> {
    await this.db
      .insert(rotomBidkeaPieces)
      .values({ ...piece, active: true })
      .onDuplicateKeyUpdate({
        set: {
          name: piece.name,
          description: piece.description,
          room: piece.room,
          price: piece.price,
          w: piece.w,
          h: piece.h,
          d: piece.d,
          skinId: piece.skinId,
          skinType: piece.skinType,
          code: piece.code,
          sortOrder: piece.sortOrder,
          active: true,
        },
      });
  }

  async deactivateMissing(slugs: string[]): Promise<string[]> {
    const where =
      slugs.length > 0
        ? and(
            eq(rotomBidkeaPieces.active, true),
            notInArray(rotomBidkeaPieces.slug, slugs),
          )
        : eq(rotomBidkeaPieces.active, true);
    const stale = await this.db
      .select({ slug: rotomBidkeaPieces.slug })
      .from(rotomBidkeaPieces)
      .where(where);
    if (stale.length === 0) return [];
    await this.db
      .update(rotomBidkeaPieces)
      .set({ active: false })
      .where(
        inArray(
          rotomBidkeaPieces.slug,
          stale.map((s) => s.slug),
        ),
      );
    return stale.map((s) => s.slug);
  }
}
