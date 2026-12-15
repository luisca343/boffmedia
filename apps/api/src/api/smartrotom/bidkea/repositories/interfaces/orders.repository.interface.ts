import type { BidkeaOrderStatus } from '@/_db/schema/SmartRotomBidkea';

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
  txId: number | null;
  createdAt: Date;
  paidAt: Date | null;
  lines: OrderLineRow[];
}

export interface PendingOrderInput {
  code: string;
  buyerUuid: string;
  idempotencyKey: string;
  total: number;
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
   * and each line points at its row. A no-op returning the stored order when it is already paid;
   * throws when it is cancelled.
   */
  markPaidWithRows(
    orderId: number,
    txId: number,
    rows: DeliveryRowInput[],
  ): Promise<OrderRow>;
  /** pending -> cancelled, giving back the edition numbers it held. Never touches a paid order. */
  cancel(orderId: number): Promise<void>;
  /**
   * The in-game name of each numbered delivery row (RF-63), joined rotom_inventory -> order
   * line -> edition unit. Rows that are not an edition unit are absent from the map.
   */
  editionNames(inventoryIds: number[]): Promise<Map<number, string>>;
  /** Paid lines not yet delivered in game, newest first. */
  listPendingByBuyer(buyerUuid: string): Promise<PickupRow[]>;
  /** The last 20 delivered lines, newest delivery first. */
  listDeliveredLast20(buyerUuid: string): Promise<PickupRow[]>;
}
