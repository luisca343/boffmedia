import type { RecipientMatch } from './starbank-account.repository';

/** Most players one owner may star; a guard against a runaway client, not a product feature. */
export const MAX_FAVORITES = 50;

export interface IStarbankFavoriteRepository {
  /** The owner's favorites as recipient rows (name, main account, last seen), by name. */
  listByOwner(ownerUuid: string): Promise<RecipientMatch[]>;

  /**
   * Stars `accountId` for the owner. Idempotent: starring twice keeps one row and is not an
   * error. Throws BANK_FAVORITE_LIMIT when a NEW row would exceed `max`.
   */
  add(ownerUuid: string, accountId: number, max: number): Promise<void>;

  /** Unstars; removing something that is not starred is a no-op. */
  remove(ownerUuid: string, accountId: number): Promise<void>;
}
