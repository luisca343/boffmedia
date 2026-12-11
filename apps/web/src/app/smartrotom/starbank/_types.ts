import type { CategoryId } from "./_utils/categories";

/** Local view-model types for the Starbank UI. Compatible with the shared
 *  `StarBankAccount` / `StarBankTransaction` (which carry these fields). */

export type AccountType = "MAIN" | "SECONDARY" | (string & {});

export interface SBAccount {
  id: number;
  name: string;
  balance: number;
  type: AccountType;
  image?: string;
}

export interface SBTransaction {
  /** Stable ledger id (newest rows have the highest id). */
  id: number;
  from: number;
  to: number;
  amount: number;
  reason: string;
  date: string;
  fromBalance: number;
  toBalance: number;
  /** Ledger TransactionType (TRANSFERENCIA, COMPRA, MULTA, MERCADO…). */
  type?: string;
  fromName?: string;
  toName?: string;
  fromType?: string;
  toType?: string;
  /** Counterparty (the "other side") as resolved by the API for this account. */
  displayName?: string;
  displayAccountType?: string;
  displayImage?: string;
  isPayer?: boolean;
  /**
   * The row's side is one of the caller's own accounts, archived ones included (set by the
   * history routes). TODO: drop these two once `pnpm generate:shared` publishes them on
   * `StarBankTransaction`; until then they are read through this local type.
   */
  fromOwned?: boolean;
  toOwned?: boolean;
  balance?: number;
}

/** A record a movement points at, resolved from the reason text (never guessed). */
export interface RelatedLink {
  kind: "order" | "fine" | "fineRefund" | "auction";
  code: string;
  href: string;
}

/**
 * One ledger row seen from the signed-in player's side. Built by `toMovement`
 * (`_utils/movements.ts`); every Cartera screen reads this, never the raw row.
 */
export interface Movement {
  id: number;
  /** Receipt reference, "SB-" + base36 of the id. */
  ref: string;
  date: string;
  /** Always positive; `direction` carries the sign. */
  amount: number;
  reason: string;
  /** Ledger TransactionType, when the API sent one. */
  type: string | undefined;
  direction: "in" | "out";
  /** Both sides are accounts of the same player: it moves no money out of their hands. */
  internal: boolean;
  /** The player's account this row is shown against (the payer side for an internal move). */
  accountId: number;
  accountName: string;
  /** The other side of the movement (player, shop, Teras…). */
  counterparty: string;
  counterpartyType: string | undefined;
  /** Id of the other side's account, when it is a player's MAIN account. */
  counterpartyAccountId: number | null;
  category: CategoryId;
  balanceAfter: number;
  relatedLink: RelatedLink | null;
  raw: SBTransaction;
}
