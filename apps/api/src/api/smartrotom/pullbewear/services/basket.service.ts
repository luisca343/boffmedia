import { Injectable } from '@nestjs/common';
import {
  collectionById,
  garmentById,
  PbGarmentDef,
  saleState,
} from '../catalogue';

export type QuoteLineStatus = 'ok' | 'owned' | 'ended' | 'unknown';

export interface QuoteLineResult {
  garmentId: string;
  status: QuoteLineStatus;
  /** What this line costs now. 0 for an unknown garment. */
  price: number;
  /** The list price. Equal to `price` in SL1. */
  listPrice: number;
  garment?: PbGarmentDef;
}

export interface BasketQuote {
  lines: QuoteLineResult[];
  /** Sum of the `ok` lines only. */
  total: number;
}

/**
 * Prices a basket from the catalogue. Pure: no database, no clock of its own. The checkout and
 * the quote endpoint both use it, so what the shopper was shown is what is charged.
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
    const total = out
      .filter((l) => l.status === 'ok')
      .reduce((sum, l) => sum + l.price, 0);
    return { lines: out, total };
  }
}
