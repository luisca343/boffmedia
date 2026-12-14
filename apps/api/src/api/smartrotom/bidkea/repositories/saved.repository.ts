import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomBidkeaPieces,
  rotomBidkeaSaved,
} from '@/_db/schema/SmartRotomBidkea';
import type {
  IBidkeaSavedRepository,
  SavedRow,
} from './interfaces/saved.repository.interface';
import { PIECE_COLUMNS } from './pieces.repository';

@Injectable()
export class BidkeaSavedRepository implements IBidkeaSavedRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async add(uuid: string, pieceId: number): Promise<void> {
    await this.db
      .insert(rotomBidkeaSaved)
      .values({ uuid, pieceId })
      // Already saved: a no-op update keeps the row and its first `created_at`.
      .onDuplicateKeyUpdate({ set: { uuid: sql`${rotomBidkeaSaved.uuid}` } });
  }

  async remove(uuid: string, pieceId: number): Promise<void> {
    await this.db
      .delete(rotomBidkeaSaved)
      .where(
        and(
          eq(rotomBidkeaSaved.uuid, uuid),
          eq(rotomBidkeaSaved.pieceId, pieceId),
        ),
      );
  }

  async listByUuid(uuid: string): Promise<SavedRow[]> {
    const rows = await this.db
      .select({
        savedAt: rotomBidkeaSaved.createdAt,
        piece: PIECE_COLUMNS,
      })
      .from(rotomBidkeaSaved)
      .innerJoin(
        rotomBidkeaPieces,
        eq(rotomBidkeaPieces.id, rotomBidkeaSaved.pieceId),
      )
      .where(eq(rotomBidkeaSaved.uuid, uuid))
      .orderBy(desc(rotomBidkeaSaved.createdAt), desc(rotomBidkeaPieces.id));
    return rows;
  }
}
