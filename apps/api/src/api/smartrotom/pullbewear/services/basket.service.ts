import { Injectable } from '@nestjs/common';
import {
  collectionById,
  garmentById,
  PbGarmentDef,
  PB_SETS,
  saleState,
  setShares,
} from '../catalogue';

export type QuoteLineStatus = 'ok' | 'owned' | 'ended' | 'unknown';

export interface QuoteLineResult {
  garmentId: string;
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
 * Status precedence: `unknown` (not a garment, or its collection has not opened yet) >
 * `owned` > `ended` (sale window closed) > `ok`.
 */
@Injectable()
export class BasketService {
  quote(
    lines: { garmentId: string }[],
    owned: ReadonlySet<string> | readonly string[],
    now: Date,
  ): BasketQuote {
    const ownedSet = owned instanceof Set ? owned : new Set(owned);
    const out: QuoteLineResult[] = lines.map(({ garmentId }) => {
      const garment = garmentById(garmentId);
      const collection = garment && collectionById(garment.collectionId);
      if (!garment || !collection) {
        return { garmentId, status: 'unknown', price: 0, listPrice: 0 };
      }
      const state = saleState(collection, now);
      const base = {
        garmentId,
        price: garment.price,
        listPrice: garment.price,
        garment,
      };
      if (state === 'upcoming') return { ...base, status: 'unknown' };
      if (ownedSet.has(garmentId)) return { ...base, status: 'owned' };
      if (state === 'ended') return { ...base, status: 'ended' };
      return { ...base, status: 'ok' };
    });
    const sets: BasketQuote['sets'] = [];
    for (const set of PB_SETS) {
      const mine = out.filter(
        (l) => l.status === 'ok' && set.items.includes(l.garmentId),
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
