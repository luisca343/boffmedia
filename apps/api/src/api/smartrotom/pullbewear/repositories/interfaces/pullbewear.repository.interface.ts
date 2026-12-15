import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import type { PbOwnedOrigin } from '@/_db/schema/SmartRotomPullbewear';

/** A garment a player owns, as the ownership table has it. */
export interface OwnedRow {
  uuid: string;
  garmentId: string;
}

/** A stored purchase line (replay probe). */
export interface OrderRow extends OwnedRow {
  origin: PbOwnedOrigin;
  giverUuid: string | null;
  pricePaid: number;
  txId: number | null;
  createdAt: Date;
}

/** One wardrobe entry: ownership joined to the delivery row it produced. */
export interface WardrobeRow {
  garmentId: string;
  origin: PbOwnedOrigin;
  giverUuid: string | null;
  /** The giver's player name; null for a purchase, or when the giver's account is gone. */
  giverName: string | null;
  note: string | null;
  pricePaid: number;
  txId: number | null;
  inventoryId: number | null;
  createdAt: Date;
  /** Delivery row counters; null when the inventory row is gone (set null on delete). */
  amount: number | null;
  used: number | null;
  deliveredAt: Date | null;
}

/** One saved garment (the heart). */
export interface SavedRow {
  garmentId: string;
  createdAt: Date;
}

/** One garment to grant inside the purchase transaction. */
export interface PurchaseLine {
  ownerUuid: string;
  garmentId: string;
  origin: PbOwnedOrigin;
  giverUuid: string | null;
  note: string | null;
  pricePaid: number;
  /** `skin:<aw type>` */
  itemType: string;
  /** The AW skin id. */
  itemData: string;
  itemId: string;
  sourceType: string;
}

export interface PurchaseInput {
  orderKey: string;
  lines: PurchaseLine[];
}

export type PurchaseResult =
  | { replayed: true; txId: number }
  | { replayed: false; txId: number; rows: OwnedRow[] };

export interface IPullbewearRepository {
  findWardrobe(uuid: string): Promise<WardrobeRow[]>;
  /** The player's saved garments, newest first. */
  listSaved(uuid: string): Promise<SavedRow[]>;
  /** Idempotent: saving a saved garment keeps the row and its first date. */
  save(uuid: string, garmentId: string): Promise<void>;
  /** Idempotent: removing a garment that is not saved changes nothing. */
  unsave(uuid: string, garmentId: string): Promise<void>;
  /** Whether a SmartRotom player with this Minecraft uuid exists. */
  userExists(uuid: string): Promise<boolean>;
  /** Player names by uuid; unknown uuids are absent from the map. */
  usernamesOf(uuids: string[]): Promise<Map<string, string>>;
  /** Which of the given (player, garment) pairs are already owned. */
  ownedAmong(pairs: OwnedRow[]): Promise<OwnedRow[]>;
  /** Rows of an order the player paid for or received. */
  findOrder(payer: string, orderKey: string): Promise<OrderRow[]>;
  /**
   * The atomic purchase: runs `charge(tx)` first, then writes the delivery rows and the
   * ownership rows on the same transaction. Any throw rolls everything back. A replayed charge
   * rolls back too and is reported as `{ replayed: true }`.
   */
  purchase(
    input: PurchaseInput,
    charge: (
      tx: DrizzleTx,
    ) => Promise<{ transactionId: number; replayed: boolean }>,
  ): Promise<PurchaseResult>;
}
