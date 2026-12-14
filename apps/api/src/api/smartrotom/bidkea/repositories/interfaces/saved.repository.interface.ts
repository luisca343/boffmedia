import type { PieceRow } from './pieces.repository.interface';

/** A saved piece: the piece as stored (active or not) and when the player saved it. */
export interface SavedRow {
  piece: PieceRow;
  savedAt: Date;
}

export interface IBidkeaSavedRepository {
  /** Saves a piece for a player. Saving it twice keeps the one row (and its first date). */
  add(uuid: string, pieceId: number): Promise<void>;
  /** Removes it. Removing what is not saved changes nothing. */
  remove(uuid: string, pieceId: number): Promise<void>;
  /**
   * The player's saved pieces, newest first, active or not: a piece taken off sale stays on the
   * list so the screen can dim it.
   */
  listByUuid(uuid: string): Promise<SavedRow[]>;
}
