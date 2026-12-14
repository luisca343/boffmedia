import type { BidkeaRoom, BidkeaSkinType } from '@/_db/schema/SmartRotomBidkea';

/** A catalogue piece as stored. */
export interface PieceRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  room: BidkeaRoom;
  price: number;
  w: number;
  h: number;
  d: number;
  skinId: string;
  skinType: BidkeaSkinType;
  code: string;
  sortOrder: number;
  active: boolean;
}

/** What the catalogue loader writes per piece (everything but `id` and `active`). */
export type PieceUpsert = Omit<PieceRow, 'id' | 'active'>;

export interface IBidkeaPiecesRepository {
  /** Active pieces, ordered by `sort_order` then id. */
  findActive(): Promise<PieceRow[]>;
  /** The pieces with these slugs, active or not (the caller decides what inactive means). */
  findBySlugs(slugs: string[]): Promise<PieceRow[]>;
  /** The pieces with these ids, active or not (stored order lines point at them). */
  findByIds(ids: number[]): Promise<PieceRow[]>;
  /** Every piece, active or not: the loader diffs the file against it. */
  findAll(): Promise<PieceRow[]>;
  /** Insert or update by slug; the piece becomes active. */
  upsertBySlug(piece: PieceUpsert): Promise<void>;
  /** Sets `active = 0` on every active piece whose slug is not in `slugs`; returns those slugs. */
  deactivateMissing(slugs: string[]): Promise<string[]>;
}
