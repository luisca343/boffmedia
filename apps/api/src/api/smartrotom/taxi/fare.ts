/**
 * What a trip costs. **The server decides this, not the browser.**
 *
 * A crafted request must never ride anywhere for whatever it likes, so what is charged is
 * always recomputed here from the player's real position and the real stop. The web keeps NO
 * copy of these numbers: it reads them from `GET /smartrotom/taxi/config` for its list
 * estimates and from `GET /smartrotom/taxi/quote` (which runs `quoteFare` below) for the
 * ticket. Changing a constant changes what players are charged.
 */
export const MINIMUM_FARE = 100;
export const PRICE_PER_BLOCK = 0.5;

/**
 * Bonotaxi: the 10th trip is free, up to the cap. Nine paid trips seal nine boxes, the next
 * one is covered. 0 disables the card. The Taxi company absorbs the discount: no ledger
 * movement, the discount is simply not charged.
 */
export const BONOTAXI_EVERY = 10;
export const BONOTAXI_CAP = 1500;

/**
 * Group trips: the caller pays this share of the base fare again for every rider who ARRIVES
 * (never a rider who was left behind). The Bonotaxi discount applies to the base only.
 * `INVITE_RADIUS` is how close (blocks) a rider must stand to be invited and to be taken along.
 */
export const GROUP_SURCHARGE = 0.6;
export const INVITE_RADIUS = 8;
export const MAX_RIDERS = 4;

/** The concept every fare is written to the ledger with. A trip IS its transfer. */
export const TRIP_CONCEPT_PREFIX = 'Taxi a ';

/** A flat boarding fare plus distance. */
export function priceFor(distanceInBlocks: number): number {
  return Math.ceil(MINIMUM_FARE + distanceInBlocks * PRICE_PER_BLOCK);
}

export interface FareQuote {
  distance: number;
  /** Full fare before the Bonotaxi: boarding plus distance. */
  base: number;
  /** The distance part of `base` (base minus the boarding fare). */
  distanceFare: number;
  /** Riders this quote counts (those who will be, or were, taken along). */
  riders: number;
  /** What the riders add: `riders` x ceil(base x GROUP_SURCHARGE). 0 for a solo trip. */
  surcharge: number;
  /** What the Bonotaxi takes off the base; 0 unless this trip is the free one. */
  discount: number;
  /** What the player is charged. */
  total: number;
  /** True when the Bonotaxi covers this trip. */
  free: boolean;
  /** Boxes sealed on the card before this trip, 0 to 9. */
  sealed: number;
}

/**
 * THE price of one trip, used by both `GET /quote` and `takeTrip` so the ticket and the charge
 * can never be computed two ways. `sealed` is the number of boxes already sealed.
 */
export function quoteFare(input: {
  distance: number;
  sealed: number;
  riders?: number;
}): FareQuote {
  const base = priceFor(input.distance);
  const riders = Math.max(0, Math.floor(input.riders ?? 0));
  const surcharge = riders * Math.ceil(base * GROUP_SURCHARGE);
  const free = BONOTAXI_EVERY > 0 && input.sealed >= BONOTAXI_EVERY - 1;
  const discount = free ? Math.min(base, BONOTAXI_CAP) : 0;
  return {
    distance: input.distance,
    base,
    distanceFare: base - MINIMUM_FARE,
    riders,
    surcharge,
    discount,
    total: base + surcharge - discount,
    free,
    sealed: input.sealed,
  };
}

/** Horizontal distance only: the fare is priced on the map, and Y is not on the map. */
export function distanceBetween(
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * How close counts as "standing at the stop" when resolving an ambiguous teleport.
 *
 * The mod puts a passenger on the first standable block at or near the stop's stored point,
 * searching up to 4 blocks vertically, and a player can take a step before the position is
 * read back. Generous enough to cover both, tight enough that a player who never moved cannot
 * be mistaken for one who arrived — stops are far further apart than this.
 */
export const ARRIVAL_TOLERANCE_BLOCKS = 8;
