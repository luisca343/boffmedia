import { Injectable } from '@nestjs/common';
import type { IPullbewearRepository } from '../repositories/interfaces/pullbewear.repository.interface';
import {
  collectionById,
  garmentById,
  PbGarmentDef,
  PB_SETS,
  saleState,
  setShares,
} from '../catalogue';

/** `invalid` is a gift that cannot be given: to oneself, to nobody, or of a garment no longer sold. */
export type QuoteLineStatus = 'ok' | 'owned' | 'ended' | 'unknown' | 'invalid';

/** A basket line: for the payer, or a gift for `giftTo`. */
export interface BasketLine {
  garmentId: string;
  giftTo?: string;
}

/** What the quote needs to know about gift recipients; see `loadGiftContext`. */
export interface GiftContext {
  payer: string;
  /** Recipients that are SmartRotom players. */
  recipients: ReadonlySet<string>;
  /** `${uuid}|${garmentId}` of every pair a recipient already owns. */
  recipientOwned: ReadonlySet<string>;
}

/** Looks up what a quote of gift lines depends on: who exists and what they own. */
export async function loadGiftContext(
  repository: IPullbewearRepository,
  payer: string,
  lines: BasketLine[],
): Promise<GiftContext> {
  const gifts = lines.filter((l) => l.giftTo);
  const targets = [...new Set(gifts.map((l) => l.giftTo as string))];
  const exists = await Promise.all(
    targets.map((uuid) => repository.userExists(uuid)),
  );
  const owned = await repository.ownedAmong(
    gifts.map((l) => ({ uuid: l.giftTo as string, garmentId: l.garmentId })),
  );
  return {
    payer,
    recipients: new Set(targets.filter((_, i) => exists[i])),
    recipientOwned: new Set(owned.map((o) => `${o.uuid}|${o.garmentId}`)),
  };
}

export interface QuoteLineResult {
  garmentId: string;
  /** Set on a gift line. */
  giftTo?: string;
  status: QuoteLineStatus;
  /** What this line costs now. 0 for an unknown garment. */
  price: number;
  /** The list price. Below it only when a set price applies. */
  listPrice: number;
  garment?: PbGarmentDef;
}

export interface BasketQuote {
  lines: QuoteLineResult[];
  /** Sum of the `ok` lines only. */
  total: number;
  /** The sets whose price applied, with what the shopper saved against list prices. */
  sets: { setId: string; saved: number }[];
}

/**
 * Prices a basket from the catalogue. Pure: no database, no clock of its own. The checkout and
 * the quote endpoint both use it, so what the shopper was shown is what is charged.
 *
 * Set price: when every piece of a set is owned or an `ok` line of the basket, and the set's
 * collection is on sale, each of the set's lines in the basket costs its share of the set price
 * (owned pieces are not charged). Pass the ownership of the set siblings too (`quoteScope`).
 *
 * Gift lines (`giftTo`) are charged to the payer at list price and are never part of a set: they
 * neither take a set share nor count towards completing one. `invalid` (self, unknown recipient,
 * or a garment whose sale window closed) > `owned` (the recipient has it) > `ok`.
 *
 * Status precedence: `unknown` (not a garment, or its collection has not opened yet) >
 * `owned` > `ended` (sale window closed) > `ok`.
 */
@Injectable()
export class BasketService {
  quote(
    lines: BasketLine[],
    owned: ReadonlySet<string> | readonly string[],
    now: Date,
    gifts?: GiftContext,
  ): BasketQuote {
    const ownedSet = owned instanceof Set ? owned : new Set(owned);
    const out: QuoteLineResult[] = lines.map(({ garmentId, giftTo }) => {
      const garment = garmentById(garmentId);
      const collection = garment && collectionById(garment.collectionId);
      const gift = giftTo ? { giftTo } : {};
      if (!garment || !collection) {
        return {
          garmentId,
          ...gift,
          status: 'unknown',
          price: 0,
          listPrice: 0,
        };
      }
      const state = saleState(collection, now);
      const base = {
        garmentId,
        ...gift,
        price: garment.price,
        listPrice: garment.price,
        garment,
      };
      if (giftTo) {
        if (state === 'upcoming') return { ...base, status: 'unknown' };
        if (
          !gifts ||
          giftTo === gifts.payer ||
          !gifts.recipients.has(giftTo) ||
          state === 'ended'
        ) {
          return { ...base, status: 'invalid' };
        }
        if (gifts.recipientOwned.has(`${giftTo}|${garmentId}`)) {
          return { ...base, status: 'owned' };
        }
        return { ...base, status: 'ok' };
      }
      if (state === 'upcoming') return { ...base, status: 'unknown' };
      if (ownedSet.has(garmentId)) return { ...base, status: 'owned' };
      if (state === 'ended') return { ...base, status: 'ended' };
      return { ...base, status: 'ok' };
    });
    const sets: BasketQuote['sets'] = [];
    for (const set of PB_SETS) {
      const mine = out.filter(
        (l) =>
          l.status === 'ok' && !l.giftTo && set.items.includes(l.garmentId),
      );
      const collection = collectionById(set.collectionId);
      if (!mine.length || !collection || saleState(collection, now) !== 'on') {
        continue;
      }
      const complete = set.items.every(
        (id) => ownedSet.has(id) || mine.some((l) => l.garmentId === id),
      );
      if (!complete) continue;
      const shares = setShares(set);
      for (const line of mine) line.price = shares[line.garmentId];
      const saved = mine.reduce((acc, l) => acc + l.listPrice - l.price, 0);
      sets.push({ setId: set.id, saved: Math.max(0, saved) });
    }
    const total = out
      .filter((l) => l.status === 'ok')
      .reduce((sum, l) => sum + l.price, 0);
    return { lines: out, total, sets };
  }
}
