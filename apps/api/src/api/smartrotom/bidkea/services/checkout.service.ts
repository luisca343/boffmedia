import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { randomInt } from 'node:crypto';
import {
  BIDKEA_EDITIONS_REPOSITORY_TOKEN,
  BIDKEA_ORDERS_REPOSITORY_TOKEN,
  BIDKEA_PIECES_REPOSITORY_TOKEN,
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { NotificationsService } from '../../notifications/notifications.service';
import type { IStarbankAccountRepository } from '../../starbank/repositories/interfaces/starbank-account.repository';
import { StarbankHouseAccountService } from '../../starbank/services/starbank-house-account.service';
import { BIDKEA_ACCOUNT } from '../../starbank/house-accounts';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import type {
  IBidkeaOrdersRepository,
  OrderRow,
  PickupRow,
} from '../repositories/interfaces/orders.repository.interface';
import type {
  BidkeaOrders,
  BidkeaPickupLine,
} from '../dto/bidkea-responses.dto';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';
import {
  EditionRefusal,
  EditionRefusedError,
  type IBidkeaEditionsRepository,
} from '../repositories/interfaces/editions.repository.interface';

/** The typed refusal of an edition line; the message names the piece by slug, as the client reads it. */
const EDITION_REFUSAL_CODES: Record<EditionRefusal, ApiErrorCode> = {
  soldOut: ApiErrorCode.BIDKEA_EDITION_SOLD_OUT,
  closed: ApiErrorCode.BIDKEA_EDITION_CLOSED,
  owned: ApiErrorCode.BIDKEA_EDITION_OWNED,
};

/** The carrier item every delivered skin travels as (the Caja hands the skin over through it). */
export const BIDKEA_CARRIER_ITEM = 'armourers_workshop:skin';

/** 32 symbols, without 0 O 1 I, so a code read aloud or copied by hand is not ambiguous. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_ATTEMPTS = 5;

/** `BK-` plus 8 random symbols. Random on purpose: a sequence would leak the sales count. */
export function newOrderCode(): string {
  let tail = '';
  for (let i = 0; i < 8; i += 1) tail += CODE_ALPHABET[randomInt(32)];
  return `BK-${tail}`;
}

function isDuplicateKey(error: unknown): boolean {
  const e = error as {
    code?: string;
    errno?: number;
    cause?: { code?: string; errno?: number };
  } | null;
  return (
    e?.cause?.code === 'ER_DUP_ENTRY' ||
    e?.code === 'ER_DUP_ENTRY' ||
    e?.cause?.errno === 1062 ||
    e?.errno === 1062
  );
}

export interface CheckoutInput {
  key: string;
  lines: { slug: string; qty: number }[];
  /** The total the player was shown; a new purchase at another total is refused (RF-26). */
  expectedTotal: number;
  /**
   * A gift: the recipient picked from the player search. `toUuid` is the identity (a name can
   * change hands); `to` is the name as shown, used alone only by clients that predate `toUuid`.
   */
  gift?: { to: string; toUuid?: string; note?: string };
}

/**
 * StarBank's refusals of a player -> house charge that are permanent (the same call can never
 * succeed), read from StarbankHouseAccountService.credit and StarbankTransactionRepository.create
 * (review W-M5). The order is cancelled when its charge is not in the ledger, and the player told:
 * - «Insufficient balance» -> BIDKEA_SHORT_BALANCE
 * - «Player <uuid> has no main StarBank account» -> BIDKEA_NO_ACCOUNT
 * - BANK_ACCOUNT_ARCHIVED (the Bidkea house account was archived) -> BIDKEA_FAILED
 * - «Source account not found», «Destination account not found» -> BIDKEA_FAILED
 * - «Balance exceeds the supported range» -> BIDKEA_FAILED
 * - «Invalid transfer amount or accounts», «Amount must be a positive number» -> BIDKEA_FAILED
 * - «House account "…" (…) does not exist» (the house-accounts seed has not run) -> BIDKEA_FAILED
 * Anything else may hide a charge and stays BIDKEA_PENDING: «Transaction failed» (StarBank's catch
 * around the ledger transaction, which can fail after its COMMIT), a deadlock, a dropped connection,
 * BANK_IDEMPOTENCY_CONFLICT (a ledger row already holds this order's key), any unlisted error.
 */
const PERMANENT_REFUSALS: { match: RegExp; code: ApiErrorCode }[] = [
  { match: /insufficient balance/i, code: ApiErrorCode.BIDKEA_SHORT_BALANCE },
  {
    match: /has no main StarBank account/i,
    code: ApiErrorCode.BIDKEA_NO_ACCOUNT,
  },
  {
    match: /^(Source|Destination) account not found$/,
    code: ApiErrorCode.BIDKEA_FAILED,
  },
  {
    match: /^Balance exceeds the supported range$/,
    code: ApiErrorCode.BIDKEA_FAILED,
  },
  {
    match:
      /^(Invalid transfer amount or accounts|Amount must be a positive number)$/,
    code: ApiErrorCode.BIDKEA_FAILED,
  },
  {
    match: /^House account ".*" \(.*\) does not exist\./,
    code: ApiErrorCode.BIDKEA_FAILED,
  },
];

/** The typed answer to a permanent StarBank refusal, or null when the charge may still have landed. */
export function permanentRefusal(error: unknown): ApiErrorCode | null {
  const e = error as { code?: unknown; message?: unknown } | null;
  if (e?.code === ApiErrorCode.BANK_ACCOUNT_ARCHIVED) {
    return ApiErrorCode.BIDKEA_FAILED;
  }
  const message = typeof e?.message === 'string' ? e.message : '';
  return PERMANENT_REFUSALS.find((r) => r.match.test(message))?.code ?? null;
}

const REFUSAL_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  [ApiErrorCode.BIDKEA_SHORT_BALANCE]: 'Insufficient balance',
  [ApiErrorCode.BIDKEA_NO_ACCOUNT]: 'The buyer has no StarBank account',
};

/** A same-order request whose debit is in flight answers this; the client retries with the same key. */
function chargeInFlight(): ConflictError {
  return new ConflictError(
    ApiErrorCode.BIDKEA_PENDING,
    'Another request is paying this order; retry with the same key',
  );
}

/** The link the gift notice opens: the recipient's own Recogida. */
export const BIDKEA_GIFT_LINK = '/smartrotom/bidkea/recogida';

/** A note as stored: trimmed, and absent when nothing but spaces was written. */
function cleanNote(note: string | undefined): string | null {
  const trimmed = note?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export interface CheckoutResult {
  orderCode: string;
  lines: { slug: string; name: string; qty: number; unitPrice: number }[];
  total: number;
  balanceAfter: number;
  replayed: boolean;
}

/**
 * The money flow. Order first (pending, UNIQUE per buyer and key), then a charge mark on it, then
 * ONE StarBank charge keyed `bidkea:<code>`, then one transaction that marks the order paid and
 * writes the delivery rows. A retry with the same `key` reads the ledger before any debit, so a
 * crash between the charge and the rows charges nothing again and finishes the rows; while a debit
 * is in flight, every other same-key request answers BIDKEA_PENDING and never cancels the order.
 */
@Injectable()
export class BidkeaCheckoutService {
  constructor(
    private readonly logger: Logger,
    @Inject(BIDKEA_PIECES_REPOSITORY_TOKEN)
    private readonly pieces: IBidkeaPiecesRepository,
    @Inject(BIDKEA_ORDERS_REPOSITORY_TOKEN)
    private readonly orders: IBidkeaOrdersRepository,
    @Inject(BIDKEA_EDITIONS_REPOSITORY_TOKEN)
    private readonly editions: IBidkeaEditionsRepository,
    private readonly houseAccounts: StarbankHouseAccountService,
    // Only to ask whether a gift's recipient has a main account to hold the pieces' owner.
    @Inject(STARBANK_ACCOUNT_REPOSITORY_TOKEN)
    private readonly accounts: Pick<
      IStarbankAccountRepository,
      'findUserMainAccount'
    >,
    private readonly notifications: NotificationsService,
  ) {}

  async checkout(
    buyerUuid: string,
    input: CheckoutInput,
  ): Promise<CheckoutResult> {
    const stored = await this.orders.findByKey(buyerUuid, input.key);
    if (stored) return this.resume(stored, input);

    // A gift is one regular piece, once, for another player (RF-71, RF-72).
    if (input.gift && (input.lines.length !== 1 || input.lines[0].qty !== 1)) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_GIFT_INVALID,
        'A gift is one piece, once',
      );
    }

    // The server prices everything: the client sends slugs and quantities, never a price.
    const bySlug = new Map(
      (await this.pieces.findBySlugs(input.lines.map((l) => l.slug))).map(
        (p) => [p.slug, p],
      ),
    );
    const missing = input.lines
      .filter((l) => !bySlug.get(l.slug)?.active)
      .map((l) => l.slug);
    if (missing.length > 0) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_PIECE_UNAVAILABLE,
        `Not on sale: ${missing.join(', ')}`,
      );
    }
    // A numbered piece is one per player: its line is always qty 1, whatever the client sent.
    const editionOf = new Map(
      (
        await this.editions.findByPieceIds(
          input.lines.map((l) => bySlug.get(l.slug)!.id),
        )
      ).map((e) => [e.pieceId, e.id]),
    );
    const recipientUuid = input.gift
      ? await this.giftRecipient(buyerUuid, input.gift, editionOf.size > 0)
      : null;
    const priced = input.lines.map((l) => {
      const piece = bySlug.get(l.slug)!;
      const editionId = editionOf.get(piece.id);
      return {
        pieceId: piece.id,
        qty: editionId ? 1 : l.qty,
        unitPrice: piece.price,
        ...(editionId ? { editionId } : {}),
      };
    });
    const total = priced.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
    // A price moved between the player's screen and Pagar: refuse before any order exists, so the
    // player never pays a total they did not see (RF-26). Nothing is written or charged.
    if (total !== input.expectedTotal) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_PRICE_CHANGED,
        `Prices changed: ${total}`,
      );
    }

    let pending: { order: OrderRow; created: boolean };
    try {
      pending = await this.createPending(
        buyerUuid,
        input.key,
        total,
        priced,
        recipientUuid
          ? { recipientUuid, note: cleanNote(input.gift?.note) }
          : null,
      );
    } catch (error) {
      // Sold out, closed or already owned: nothing was written and nothing is charged.
      if (!(error instanceof EditionRefusedError)) throw error;
      const slug = input.lines.find(
        (l) => bySlug.get(l.slug)!.id === error.pieceId,
      )!.slug;
      throw new ConflictError(
        EDITION_REFUSAL_CODES[error.reason],
        `Edition unavailable: ${slug}`,
      );
    }
    const { order, created } = pending;
    // Two identical requests raced and the other one inserted first: it owns the flow.
    return created ? this.charge(order, false) : this.resume(order, input);
  }

  /**
   * The gift's recipient: the picked player's uuid, checked against the player directory (review
   * W-M4: the uuid is the identity, so a name given up and taken by someone else never redirects a
   * gift); by name only for a client that sends no uuid. Refused (nothing written, nothing charged):
   * an unknown player, the buyer themself, a numbered piece (editions are not giftable), a
   * recipient without a StarBank account.
   */
  private async giftRecipient(
    buyerUuid: string,
    gift: NonNullable<CheckoutInput['gift']>,
    numbered: boolean,
  ): Promise<string> {
    const player = await this.findRecipient(gift);
    if (!player) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_GIFT_UNKNOWN_PLAYER,
        'No player with that name',
      );
    }
    if (player.uuid === buyerUuid) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_GIFT_INVALID,
        'A gift is for another player',
      );
    }
    if (numbered) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_GIFT_INVALID,
        'Numbered editions cannot be given',
      );
    }
    if (!(await this.accounts.findUserMainAccount(player.uuid))) {
      throw new ConflictError(
        ApiErrorCode.BIDKEA_GIFT_NO_ACCOUNT,
        'The recipient has no StarBank account',
      );
    }
    return player.uuid;
  }

  /** The directory's player for a gift body: by uuid when it carries one, else by exact name. */
  private async findRecipient(
    gift: NonNullable<CheckoutInput['gift']>,
  ): Promise<{ uuid: string } | null> {
    if (!gift.toUuid) return this.orders.findPlayerByName(gift.to.trim());
    const wanted = gift.toUuid.toLowerCase();
    const found = [...(await this.orders.usernamesOf([gift.toUuid])).keys()];
    const uuid = found.find((u) => u.toLowerCase() === wanted);
    return uuid ? { uuid } : null;
  }

  /**
   * The stored order is the same gift (or the same non-gift) the retry describes. A body with a
   * uuid compares it to the stored recipient, so a rename between a lost reply and the retry is
   * still the same gift (review W-M4).
   */
  private async sameGift(
    order: OrderRow,
    gift: CheckoutInput['gift'],
  ): Promise<boolean> {
    if (!gift || !order.recipientUuid) return !gift && !order.recipientUuid;
    if ((order.note ?? null) !== cleanNote(gift.note)) return false;
    if (gift.toUuid) {
      return gift.toUuid.toLowerCase() === order.recipientUuid.toLowerCase();
    }
    const player = await this.orders.findPlayerByName(gift.to.trim());
    return player?.uuid === order.recipientUuid;
  }

  private async createPending(
    buyerUuid: string,
    key: string,
    total: number,
    lines: {
      pieceId: number;
      qty: number;
      unitPrice: number;
      editionId?: number;
    }[],
    gift: { recipientUuid: string; note: string | null } | null,
  ): Promise<{ order: OrderRow; created: boolean }> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.orders.createPending({
          code: newOrderCode(),
          buyerUuid,
          idempotencyKey: key,
          total,
          lines,
          ...(gift
            ? {
                recipientUuid: gift.recipientUuid,
                ...(gift.note ? { note: gift.note } : {}),
              }
            : {}),
        });
      } catch (error) {
        // A code collision (never seen in practice): draw another one.
        if (!isDuplicateKey(error) || attempt === CODE_ATTEMPTS) throw error;
      }
    }
  }

  /**
   * What waits for the player in game (their purchases and the gifts sent to them), the last 20
   * collected, and the last 20 gifts they sent with whether each was collected (RF-74).
   */
  async listOrders(buyerUuid: string): Promise<BidkeaOrders> {
    await this.completeCharged(buyerUuid);
    const [pending, delivered, sent] = await Promise.all([
      this.orders.listPendingByBuyer(buyerUuid),
      this.orders.listDeliveredLast20(buyerUuid),
      this.orders.listSentGifts(buyerUuid),
    ]);
    const line = (r: PickupRow): BidkeaPickupLine => ({
      orderCode: r.orderCode,
      slug: r.slug,
      name: r.name,
      qty: r.qty,
      paidAt: r.paidAt?.toISOString() ?? null,
      deliveredAt: r.deliveredAt?.toISOString() ?? null,
      editionNumber: r.editionNumber,
      tirada: r.tirada,
      fromName: r.fromName,
      note: r.note,
    });
    return {
      pending: pending.map(line),
      delivered: delivered.map(line),
      sent: sent.map((g) => ({
        orderCode: g.orderCode,
        slug: g.slug,
        name: g.name,
        toName: g.toName,
        paidAt: g.paidAt?.toISOString() ?? null,
        deliveredAt: g.deliveredAt?.toISOString() ?? null,
      })),
    };
  }

  /**
   * The key already has an order: finish it, answer with it, or refuse. An order whose own charge is
   * in the ledger is always completed at its stored total, whatever the catalogue says now. An
   * uncharged one is charged only at today's prices: when they moved, it is cancelled and answered
   * BIDKEA_PRICE_CHANGED, so the player never pays a total they were not shown (review W-M2).
   */
  private async resume(
    order: OrderRow,
    input: CheckoutInput,
  ): Promise<CheckoutResult> {
    const ids = order.lines.map((l) => l.pieceId);
    const byId = new Map(
      (await this.pieces.findByIds(ids)).map((p) => [p.id, p]),
    );
    const numbered = new Set(
      (await this.editions.findByPieceIds(ids)).map((e) => e.pieceId),
    );
    const sameBasket =
      order.lines.length === input.lines.length &&
      order.lines.every((l) => {
        const slug = byId.get(l.pieceId)?.slug;
        return input.lines.some(
          (i) =>
            i.slug === slug && (i.qty === l.qty || numbered.has(l.pieceId)),
        );
      });
    if (!sameBasket || !(await this.sameGift(order, input.gift))) {
      throw new ConflictError(
        ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT,
        'The key belongs to a different purchase',
      );
    }
    if (order.status === 'paid') return this.result(order, byId, true);
    if (order.status === 'cancelled') {
      // Its charge landed after a refusal cancelled it (review W-M3): completed, never refused.
      const txId = await this.orders.chargeOf(order.id);
      if (txId !== null) return this.complete(order, txId, byId, true);
      // A definitive refusal: nothing was charged, and the client starts again with a new key.
      throw new ConflictError(
        ApiErrorCode.BIDKEA_FAILED,
        'This purchase was refused; start a new one with a new key',
      );
    }
    const liveTotal = order.lines.reduce(
      (sum, l) => sum + l.qty * (byId.get(l.pieceId)?.price ?? l.unitPrice),
      0,
    );
    if (liveTotal !== order.total) {
      const found = await this.orders.cancel(order.id);
      if (found.outcome === 'charged') {
        return this.complete(order, found.txId, byId, true);
      }
      if (found.outcome === 'paid') return this.reloaded(order, byId);
      // Another same-key request is mid-debit (review N-RACE): its charge may still land.
      if (found.outcome === 'charging') throw chargeInFlight();
      throw new ConflictError(
        ApiErrorCode.BIDKEA_PRICE_CHANGED,
        `Prices changed: ${liveTotal}`,
      );
    }
    return this.charge(order, true, byId);
  }

  /**
   * Charges the order at most once. It is marked as being charged first (review N-RACE), so a
   * same-key request that arrives mid-debit answers BIDKEA_PENDING instead of cancelling it or
   * debiting again. An existing order (a retry, or a mark held by another request) reads the ledger
   * before any debit (review N-MAIN): a charge that landed is completed, never debited again, even
   * when the buyer's main account changed since (StarBank's key is unique per paying account only).
   */
  private async charge(
    order: OrderRow,
    replayed: boolean,
    knownPieces?: Map<number, PieceRow>,
  ): Promise<CheckoutResult> {
    const byId = knownPieces ?? (await this.piecesOf(order));

    const mark = await this.orders.claimCharge(order.id);
    if (mark === null || replayed) {
      const landed = await this.orders.chargeOf(order.id);
      if (landed !== null) return this.complete(order, landed, byId, replayed);
    }
    if (mark === null) throw chargeInFlight();

    let txId: number;
    try {
      txId = await this.houseAccounts.credit(
        BIDKEA_ACCOUNT,
        order.buyerUuid,
        order.total,
        TransactionType.COMPRA,
        `Bidkea ${order.code}`,
        `bidkea:${order.code}`,
      );
    } catch (error: any) {
      return this.refuse(order, error, byId, replayed, mark);
    }
    return this.complete(order, txId, byId, replayed);
  }

  /** Finishes a charged order with its ledger row and answers with it. */
  private async complete(
    order: OrderRow,
    txId: number,
    byId: Map<number, PieceRow>,
    replayed: boolean,
  ): Promise<CheckoutResult> {
    let paid: OrderRow;
    try {
      paid = await this.finish(order, txId, byId);
    } catch (error: any) {
      // The money moved but the rows did not land. The order stays as it was; retrying with the
      // same key finds the charge again and writes the rows, and so does the buyer's next Recogida
      // load (completeCharged).
      this.logger.error(
        `Bidkea ${order.code}: charged (tx ${txId}) but the delivery rows failed: ${error?.message}`,
      );
      throw new ConflictError(
        ApiErrorCode.BIDKEA_PENDING,
        'Charged, not yet completed; retry with the same key',
      );
    }
    return this.result(paid, byId, replayed);
  }

  /** The order as another call left it (paid meanwhile), as a replay. */
  private async reloaded(
    order: OrderRow,
    byId: Map<number, PieceRow>,
  ): Promise<CheckoutResult> {
    const now = await this.orders.findByKey(
      order.buyerUuid,
      order.idempotencyKey,
    );
    return this.result(now ?? order, byId, true);
  }

  private async piecesOf(order: OrderRow): Promise<Map<number, PieceRow>> {
    return new Map(
      (await this.pieces.findByIds(order.lines.map((l) => l.pieceId))).map(
        (p) => [p.id, p],
      ),
    );
  }

  /**
   * pending -> paid with its delivery rows, in the repository's one transaction. Only the call that
   * moved it (paidNow, under the order's row lock) tells a gift's recipient, so the notice goes out
   * at most once per order whichever path finishes it (RF-75).
   */
  private async finish(
    order: OrderRow,
    txId: number,
    byId: Map<number, PieceRow>,
  ): Promise<OrderRow> {
    const paid = await this.orders.markPaidWithRows(
      order.id,
      txId,
      order.lines.map((l) => {
        const piece = byId.get(l.pieceId)!;
        return {
          lineId: l.id,
          itemId: BIDKEA_CARRIER_ITEM,
          itemType: `skin:${piece.skinType}`,
          itemData: piece.skinId,
          amount: l.qty,
        };
      }),
    );
    if (paid.paidNow && paid.recipientUuid) await this.notifyGift(paid, byId);
    return paid;
  }

  /**
   * The buyer's unpaid orders whose StarBank charge (`bidkea:<code>`) is already in the ledger: the
   * reply was lost and no same-key retry came, or the charge landed after a refusal cancelled the
   * order (review W-M3). Finishes them with that ledger row's id, so they show in Recogida (spec R4,
   * review W2). Never charges or credits anything: an order with no ledger row stays as it is. A
   * failure only logs; the listing still answers.
   */
  private async completeCharged(buyerUuid: string): Promise<void> {
    let charged: { order: OrderRow; txId: number }[];
    try {
      charged = await this.orders.findChargedPending(buyerUuid);
    } catch (error: any) {
      this.logger.error(
        `Bidkea: could not look for charged pending orders: ${error?.message}`,
      );
      return;
    }
    for (const { order, txId } of charged) {
      try {
        await this.finish(order, txId, await this.piecesOf(order));
        this.logger.warn(
          `Bidkea ${order.code}: completed from its ledger row (tx ${txId})`,
        );
      } catch (error: any) {
        this.logger.error(
          `Bidkea ${order.code}: charged (tx ${txId}) and still not completed: ${error?.message}`,
        );
      }
    }
  }

  /**
   * «<jugador> te ha regalado <pieza>» to the recipient (RF-75). At most once per order: the caller
   * sends it only when its markPaidWithRows moved the order to paid (paidNow, decided under the
   * order's row lock), so no retry, replay or Recogida completion can send a second one. The
   * SmartRotom notifications table has no dedupe key, and the gift itself never depends on the
   * notice: it is already in the recipient's Recogida. So it stays best effort, like Pull&Bewear's:
   * a failure only logs and never fails a paid gift.
   */
  private async notifyGift(
    order: OrderRow,
    byId: Map<number, PieceRow>,
  ): Promise<void> {
    try {
      const names = await this.orders.usernamesOf([order.buyerUuid]);
      const from = names.get(order.buyerUuid) ?? 'Alguien';
      const piece = byId.get(order.lines[0]?.pieceId)?.name ?? 'una pieza';
      await this.notifications.createNotification({
        userUuid: order.recipientUuid!,
        type: 'bidkea.gift',
        title: `${from} te ha regalado ${piece}`,
        body: order.note
          ? `«${order.note}» Te espera en Recogida.`
          : 'Te espera en Recogida.',
        link: BIDKEA_GIFT_LINK,
      });
    } catch (error: any) {
      this.logger.error(
        `Bidkea ${order.code}: the gift notice failed: ${error?.message}`,
      );
    }
  }

  /**
   * A failed charge. Only StarBank's permanent refusals (PERMANENT_REFUSALS) end the order, and only
   * when its own charge is not in the ledger (cancel checks under the row lock, review W-M3): an
   * earlier attempt's charge that landed is completed instead, never cancelled. Every other failure
   * (a deadlock, a lost COMMIT reply, «Transaction failed») leaves it pending and answers
   * BIDKEA_PENDING: the money may or may not have moved, and only a retry with the same key (or the
   * ledger, completeCharged) can tell (review W1). Either way the debit call has returned, so this
   * request's charge mark goes first: the ledger now tells the truth, and a retry need not wait for
   * the mark to go stale. A mark another request set meanwhile stays, and cancel() answers
   * `charging` for it (review N-RACE).
   */
  private async refuse(
    order: OrderRow,
    error: any,
    byId: Map<number, PieceRow>,
    replayed: boolean,
    mark: number,
  ): Promise<CheckoutResult> {
    const message: string = error?.message ?? '';
    try {
      await this.orders.releaseCharge(order.id, mark);
    } catch (releaseError: any) {
      // The mark stays until it is stale; until then every same-key request answers PENDING.
      this.logger.error(
        `Bidkea ${order.code}: could not clear its charge mark: ${releaseError?.message}`,
      );
    }
    const code = permanentRefusal(error);
    if (!code) {
      this.logger.error(
        `Bidkea ${order.code}: the charge failed and was left pending: ${message}`,
      );
      throw new ConflictError(
        ApiErrorCode.BIDKEA_PENDING,
        'The charge outcome is unknown; retry with the same key',
      );
    }
    const found = await this.orders.cancel(order.id);
    if (found.outcome === 'charged') {
      this.logger.warn(
        `Bidkea ${order.code}: refused now (${message}) but charged earlier (tx ${found.txId}): completing it`,
      );
      return this.complete(order, found.txId, byId, replayed);
    }
    if (found.outcome === 'paid') return this.reloaded(order, byId);
    if (found.outcome === 'charging') throw chargeInFlight();
    if (code === ApiErrorCode.BIDKEA_FAILED) {
      this.logger.error(
        `Bidkea ${order.code}: StarBank refused the charge for good, order cancelled: ${message}`,
      );
    }
    throw new ConflictError(
      code,
      REFUSAL_MESSAGES[code] ?? 'The payment was refused; nothing was charged',
    );
  }

  private async result(
    order: OrderRow,
    byId: Map<number, PieceRow>,
    replayed: boolean,
  ): Promise<CheckoutResult> {
    return {
      orderCode: order.code,
      lines: order.lines.map((l) => ({
        slug: byId.get(l.pieceId)?.slug ?? '',
        name: byId.get(l.pieceId)?.name ?? '',
        qty: l.qty,
        unitPrice: l.unitPrice,
      })),
      total: order.total,
      balanceAfter: await this.houseAccounts.playerMainBalance(order.buyerUuid),
      replayed,
    };
  }
}
