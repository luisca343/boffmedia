import type { BidkeaOrderStatus } from '@/_db/schema/SmartRotomBidkea';

/**
 * How long a charge mark (claimCharge) holds off every other same-order request (review N-RACE).
 * Past it the mark is stale (the process that set it crashed) and the next request takes over after
 * checking the ledger. It must outlast the longest live debit: StarBank's ledger write retries a lock
 * wait timeout up to 3 times (starbank-transaction.repository.ts retryDeadlocks), and each wait lasts
 * up to innodb_lock_wait_timeout (MySQL default 50 s), so a live debit can run ~150 s. A shorter bound
 * would let a price-changed or refused request cancel an order whose debit is still about to commit,
 * the very race the mark closes. The cost of 300 s falls only on a crash mid-debit with no ledger
 * row: same-key retries answer BIDKEA_PENDING until then (a landed charge completes at once).
 */
export const CHARGE_MARK_STALE_SECONDS = 300;

export interface OrderLineRow {
  id: number;
  pieceId: number;
  qty: number;
  unitPrice: number;
  inventoryId: number | null;
}

export interface OrderRow {
  id: number;
  code: string;
  buyerUuid: string;
  idempotencyKey: string;
  status: BidkeaOrderStatus;
  total: number;
  /** The order's ledger row once paid; null before (a charge mark is never exposed here). */
  txId: number | null;
  createdAt: Date;
  paidAt: Date | null;
  /** A gift: who receives the pieces, and the sender's note. Null on a purchase for the buyer. */
  recipientUuid: string | null;
  note: string | null;
  lines: OrderLineRow[];
  /**
   * Set by `markPaidWithRows` only: true when THIS call moved the order from pending to paid, false
   * when it found it already paid. What makes a one-off side effect (the gift notice) once per order.
   */
  paidNow?: boolean;
}

export interface PendingOrderInput {
  code: string;
  buyerUuid: string;
  idempotencyKey: string;
  total: number;
  /** A gift: the resolved recipient and the optional note. */
  recipientUuid?: string;
  note?: string;
  /** `editionId` marks a numbered line: its unit is claimed in the same transaction (qty 1). */
  lines: {
    pieceId: number;
    qty: number;
    unitPrice: number;
    editionId?: number;
  }[];
}

/** One `rotom_inventory` delivery row to write when the order is paid. */
export interface DeliveryRowInput {
  lineId: number;
  itemId: string;
  itemType: string;
  itemData: string;
  amount: number;
}

/** A paid line as the Recogida screen shows it. */
export interface PickupRow {
  orderCode: string;
  slug: string;
  name: string;
  qty: number;
  paidAt: Date | null;
  deliveredAt: Date | null;
  /** The unit's number and run size when the line is a numbered edition, else null. */
  editionNumber: number | null;
  tirada: number | null;
  /** A gift waiting for (or collected by) its recipient: the sender's name and note. */
  fromName: string | null;
  note: string | null;
}

/** A gift the player sent, for «Regalos que has enviado». */
export interface SentGiftRow {
  orderCode: string;
  slug: string;
  name: string;
  toName: string | null;
  paidAt: Date | null;
  /** Set once the recipient collected it in game. */
  deliveredAt: Date | null;
}

/** What `cancel` found under the order's row lock. */
export type CancelOutcome =
  | { outcome: 'cancelled' }
  | { outcome: 'paid' }
  | { outcome: 'charged'; txId: number }
  /** Another request's debit is in flight (a fresh charge mark): not cancelled, outcome unknown. */
  | { outcome: 'charging' };

/** A player found by exact name in the directory (rotom_users). */
export interface DirectoryPlayer {
  uuid: string;
  name: string;
}

export interface IBidkeaOrdersRepository {
  /**
   * Inserts the order and its lines in one transaction. When (buyer, key) already exists it
   * inserts nothing and returns the stored order with `created: false`. A collision on `code`
   * alone is rethrown (duplicate-key error) so the caller can draw another code. Edition lines
   * claim their numbered unit in the same transaction; a refusal throws `EditionRefusedError`
   * and nothing is written.
   */
  createPending(
    input: PendingOrderInput,
  ): Promise<{ order: OrderRow; created: boolean }>;
  findByKey(buyerUuid: string, key: string): Promise<OrderRow | null>;
  /**
   * ONE transaction: the order becomes paid with its tx id, one inventory row per delivery row,
   * and each line points at its row. A no-op returning the stored order when it is already paid.
   * `txId` is always the order's own ledger row (`bidkea:<code>`), so a CANCELLED order is completed
   * too (its charge landed after a refusal cancelled it, review W-M3): its numbered units, given back
   * on cancel, are claimed again in the same transaction, and a run sold out meanwhile throws.
   */
  markPaidWithRows(
    orderId: number,
    txId: number,
    rows: DeliveryRowInput[],
  ): Promise<OrderRow>;
  /**
   * The buyer's unpaid orders (pending, or cancelled after their charge landed) whose charge is
   * already in the StarBank ledger: a row keyed `bidkea:<code>` from one of the buyer's accounts,
   * for the order's total. Read only; returns the ledger row id to finish each one with
   * (markPaidWithRows).
   */
  findChargedPending(
    buyerUuid: string,
  ): Promise<{ order: OrderRow; txId: number }[]>;
  /** The order's own ledger row id (same rule as findChargedPending), or null when it has none. */
  chargeOf(orderId: number): Promise<number | null>;
  /**
   * Marks a pending order as being charged, under its row lock, before the debit (review N-RACE):
   * while the mark is fresh (CHARGE_MARK_STALE_SECONDS) no other request claims it and cancel()
   * refuses to cancel it. Returns the mark (the caller's token for releaseCharge), or null when the
   * order is not pending or another request holds a fresh mark. A stale mark is taken over. Stored
   * in `tx_id` as minus the claim's epoch second (no schema change; a real ledger id is positive);
   * markPaidWithRows overwrites it with the ledger row, cancel() and releaseCharge() clear it.
   */
  claimCharge(orderId: number): Promise<number | null>;
  /**
   * Clears the caller's own mark once its debit call returned without a ledger row id (refused or
   * outcome unknown): the debit is no longer in flight, so the ledger now tells the truth. A no-op
   * when the order is no longer pending or holds another request's mark.
   */
  releaseCharge(orderId: number, mark: number): Promise<void>;
  /**
   * pending -> cancelled, giving back the edition numbers it held, ONLY when the order's own charge
   * is not in the ledger and no other request's debit is in flight (both checked under the order's
   * row lock, ledger first). Never touches a paid order. Answers what it found: `charged` (not
   * cancelled; finish it with `txId`), `charging` (a fresh mark: not cancelled, outcome unknown),
   * `paid`, or `cancelled`.
   */
  cancel(orderId: number): Promise<CancelOutcome>;
  /**
   * The in-game name of each numbered delivery row (RF-63), joined rotom_inventory -> order
   * line -> edition unit. Rows that are not an edition unit are absent from the map.
   */
  editionNames(inventoryIds: number[]): Promise<Map<number, string>>;
  /**
   * Paid lines not yet delivered in game, newest first, whose delivery row belongs to the player:
   * their own purchases and the gifts sent to them (never the gifts they sent).
   */
  listPendingByBuyer(buyerUuid: string): Promise<PickupRow[]>;
  /** The last 20 delivered lines (same ownership rule), newest delivery first. */
  listDeliveredLast20(buyerUuid: string): Promise<PickupRow[]>;
  /** The last 20 gifts the player paid for someone else, newest first, with the recipient's name. */
  listSentGifts(buyerUuid: string): Promise<SentGiftRow[]>;
  /**
   * The player with exactly this name (the directory's collation decides case), or null when no
   * player or more than one carries it.
   */
  findPlayerByName(name: string): Promise<DirectoryPlayer | null>;
  /** Player names by uuid; unknown uuids are absent. */
  usernamesOf(uuids: string[]): Promise<Map<string, string>>;
}
