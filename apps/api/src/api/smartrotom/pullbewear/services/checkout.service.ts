import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PULLBEWEAR_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { ConflictError, ValidationError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { StarbankHouseAccountService } from '../../starbank/services/starbank-house-account.service';
import { PULLBEWEAR_ACCOUNT } from '../../starbank/house-accounts';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import {
  CARRIER_ITEM,
  garmentById,
  quoteScope,
  setOf,
  skinTypeFor,
} from '../catalogue';
import type {
  IPullbewearRepository,
  OrderRow,
  PurchaseLine,
} from '../repositories/interfaces/pullbewear.repository.interface';
import { BasketService, loadGiftContext } from './basket.service';

export interface CheckoutInput {
  lines: { garmentId: string; giftTo?: string; note?: string }[];
  basketKey: string;
  expectedTotal: number;
}

export interface TicketLine {
  garmentId: string;
  name: string;
  pricePaid: number;
  /** Recipient uuid when the line was a gift for another player. */
  giftTo: string | null;
  giftToName: string | null;
}

export interface Ticket {
  /** The StarBank transaction id. */
  ticketNumber: number;
  lines: TicketLine[];
  total: number;
  /** Sets whose price applied, with what was saved against list prices. */
  sets: { setId: string; saved: number }[];
  balanceAfter: number;
  /** True when this answer is the stored result of an earlier call with the same basketKey. */
  replayed: boolean;
}

/** Mirrors the `ER_DUP_ENTRY` check used elsewhere; drizzle may wrap the driver error in `cause`. */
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

/**
 * The money flow. One purchase = one StarBank charge + one delivery row per garment + one
 * ownership row per garment, committed together by the repository (nothing persists on any
 * failure). Retrying with the same `basketKey` returns the stored ticket and charges nothing.
 */
@Injectable()
export class CheckoutService {
  constructor(
    @Inject(PULLBEWEAR_REPOSITORY_TOKEN)
    private readonly repository: IPullbewearRepository,
    private readonly basket: BasketService,
    private readonly houseAccounts: StarbankHouseAccountService,
  ) {}

  async checkout(
    uuid: string,
    input: CheckoutInput,
    now: Date = new Date(),
  ): Promise<Ticket> {
    const ids = input.lines.map((l) => l.garmentId);
    const ownKeys = input.lines.map(
      (l) => `${l.giftTo ?? uuid}|${l.garmentId}`,
    );

    // 2. Replay probe: the same basketKey already paid?
    const stored = await this.repository.findOrder(uuid, input.basketKey);
    if (stored.length > 0) {
      if (
        !sameSet(
          stored.map((r) => `${r.uuid}|${r.garmentId}`),
          ownKeys,
        )
      ) {
        throw new ConflictError(
          ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT,
          'basketKey belongs to a different basket',
        );
      }
      return this.ticketFrom(uuid, stored, true);
    }

    // 3. Re-price from the catalogue; the client's total is only a freshness check.
    const own = input.lines.filter((l) => !l.giftTo);
    const owned = await this.repository.ownedAmong(
      quoteScope(own.map((l) => l.garmentId)).map((garmentId) => ({
        uuid,
        garmentId,
      })),
    );
    const gifts = await loadGiftContext(this.repository, uuid, input.lines);
    const quote = this.basket.quote(
      input.lines,
      owned.map((o) => o.garmentId),
      now,
      gifts,
    );
    if (quote.lines.some((l) => l.status === 'invalid')) {
      throw new ValidationError(
        ApiErrorCode.PB_GIFT_INVALID,
        'A gift in the basket cannot be given to that player',
      );
    }
    if (quote.lines.some((l) => l.status === 'owned')) {
      throw new ConflictError(
        ApiErrorCode.PB_ALREADY_OWNED,
        'A garment in the basket is already owned',
      );
    }
    if (
      quote.lines.some((l) => l.status !== 'ok') ||
      quote.total !== input.expectedTotal
    ) {
      throw new ConflictError(
        ApiErrorCode.PB_QUOTE_CHANGED,
        'The basket changed since it was quoted',
      );
    }

    const accounts = await this.houseAccounts.resolveCreditAccounts(
      PULLBEWEAR_ACCOUNT,
      uuid,
    );
    const lines: PurchaseLine[] = quote.lines.map((l, i) => {
      const garment = garmentById(l.garmentId)!;
      const gift = l.giftTo !== undefined;
      return {
        ownerUuid: l.giftTo ?? uuid,
        garmentId: l.garmentId,
        origin: gift ? 'regalo' : 'compra',
        giverUuid: gift ? uuid : null,
        note: gift ? input.lines[i].note?.trim() || null : null,
        pricePaid: l.price,
        itemId: CARRIER_ITEM,
        itemType: `skin:${skinTypeFor(garment.slot)}`,
        itemData: garment.skinId,
        sourceType: 'pullbewear',
      };
    });

    // 4. The atomic purchase.
    let result;
    try {
      result = await this.repository.purchase(
        { orderKey: input.basketKey, lines },
        async (tx) => {
          try {
            return await this.houseAccounts.creditInTransaction(tx, {
              from: accounts.from,
              to: accounts.to,
              amount: quote.total,
              type: TransactionType.COMPRA,
              reason: reasonFor(ids),
              idempotencyKey: `pb:${input.basketKey}`,
            });
          } catch (error: any) {
            if (/insufficient balance/i.test(error?.message ?? '')) {
              throw new ConflictError(
                ApiErrorCode.BANK_INSUFFICIENT_FUNDS_PURCHASE,
                'Insufficient balance',
              );
            }
            throw error;
          }
        },
      );
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictError(
          ApiErrorCode.PB_ALREADY_OWNED,
          'A garment in the basket is already owned',
        );
      }
      throw error;
    }

    if (result.replayed) {
      // A concurrent identical request committed first: answer with what it stored.
      const winner = await this.repository.findOrder(uuid, input.basketKey);
      return this.ticketFrom(uuid, winner, true);
    }

    // 5. After commit: mirror the balance to the game (failure only logs).
    await this.houseAccounts.refreshGameBalance(uuid);
    const names = await this.repository.usernamesOf(
      quote.lines.flatMap((l) => (l.giftTo ? [l.giftTo] : [])),
    );
    return {
      ticketNumber: result.txId,
      lines: quote.lines.map((l) => ({
        garmentId: l.garmentId,
        name: garmentById(l.garmentId)?.name ?? l.garmentId,
        pricePaid: l.price,
        giftTo: l.giftTo ?? null,
        giftToName: l.giftTo ? (names.get(l.giftTo) ?? null) : null,
      })),
      total: quote.total,
      sets: quote.sets,
      balanceAfter: await this.houseAccounts.playerMainBalance(uuid),
      replayed: false,
    };
  }

  private async ticketFrom(
    uuid: string,
    rows: OrderRow[],
    replayed: boolean,
  ): Promise<Ticket> {
    const names = await this.repository.usernamesOf(
      rows.filter((r) => r.uuid !== uuid).map((r) => r.uuid),
    );
    return {
      ticketNumber: rows[0]?.txId ?? 0,
      lines: rows.map((r) => ({
        garmentId: r.garmentId,
        name: garmentById(r.garmentId)?.name ?? r.garmentId,
        pricePaid: r.pricePaid,
        giftTo: r.uuid !== uuid ? r.uuid : null,
        giftToName: r.uuid !== uuid ? (names.get(r.uuid) ?? null) : null,
      })),
      total: rows.reduce((sum, r) => sum + r.pricePaid, 0),
      sets: savedSets(rows),
      balanceAfter: await this.houseAccounts.playerMainBalance(uuid),
      replayed,
    };
  }
}

/** Rebuilds the set savings of a stored order: list price minus what was paid, per set. */
function savedSets(rows: OrderRow[]): Ticket['sets'] {
  const bySet = new Map<string, number>();
  for (const r of rows) {
    const set = setOf(r.garmentId);
    if (!set) continue;
    const list = garmentById(r.garmentId)?.price ?? r.pricePaid;
    bySet.set(set.id, (bySet.get(set.id) ?? 0) + list - r.pricePaid);
  }
  return [...bySet]
    .filter(([, saved]) => saved > 0)
    .map(([setId, saved]) => ({ setId, saved }));
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((x) => set.has(x));
}

/** Ledger reason: the count plus a short digest of the sorted ids, so two baskets differ. */
function reasonFor(ids: string[]): string {
  const digest = createHash('sha256')
    .update([...ids].sort().join(','))
    .digest('hex')
    .slice(0, 8);
  return `Pull&Bewear: ${ids.length} ${ids.length === 1 ? 'prenda' : 'prendas'} · ${digest}`;
}
