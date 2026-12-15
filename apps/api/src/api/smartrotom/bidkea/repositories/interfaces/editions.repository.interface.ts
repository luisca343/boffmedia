/** A numbered run as stored. */
export interface EditionRow {
  id: number;
  pieceId: number;
  serie: string;
  tirada: number;
  startsAt: Date;
  endsAt: Date;
}

/** What the loader writes per edition (the piece is resolved by slug first). */
export type EditionUpsert = Omit<EditionRow, 'id'>;

/** A run as the Ediciones screen needs it: stock, and the caller's own number when they have one. */
export interface EditionListRow extends EditionRow {
  slug: string;
  /** Numbers issued so far, held ones (an order still paying) included. */
  taken: number;
  /** When the last number went (the payment time of the latest unit); null while any is left. */
  soldOutAt: Date | null;
  mine: { number: number; boughtAt: Date | null } | null;
}

/** Why an edition line cannot be paid. Thrown inside the order transaction, before any charge. */
export type EditionRefusal = 'soldOut' | 'closed' | 'owned';

export class EditionRefusedError extends Error {
  constructor(
    readonly pieceId: number,
    readonly reason: EditionRefusal,
  ) {
    super(`Edition of piece ${pieceId} refused: ${reason}`);
    this.name = 'EditionRefusedError';
  }
}

/** One edition line of a new order: the unit is claimed for it inside the order transaction. */
export interface EditionClaim {
  editionId: number;
  pieceId: number;
  orderLineId: number;
}

export interface IBidkeaEditionsRepository {
  /** Runs of active pieces in catalogue order; `viewerUuid` fills `mine`. */
  listForCatalogue(viewerUuid?: string): Promise<EditionListRow[]>;
  /** The runs of these pieces (any state). */
  findByPieceIds(pieceIds: number[]): Promise<EditionRow[]>;
  /** Every run: the loader diffs the file against it. */
  findAll(): Promise<EditionRow[]>;
  /** Insert or update by piece. The loader has already refused a shrunk `tirada`. */
  upsertByPiece(edition: EditionUpsert): Promise<void>;
}
