import type { TaxiStop } from "@boffmedia/shared"
import type { CompassKey } from "../_utils/geo"

/** A point on the X/Z plane. Y never matters: the fare only pays for ground travel. */
export interface Position {
  x: number
  z: number
}

/**
 * What `POST /smartrotom/taxi/trip` answers. [deferred] Local until the next
 * `pnpm generate:shared` picks the API's TripResult/TaxiConfig up into @boffmedia/shared.
 */
export interface TripResult {
  stopId: string
  /** What was charged. */
  price: number
  distance: number
  transactionId: number
  /** The mod never confirmed the teleport; the trip was settled by reading the position back. */
  confirmedByPosition: boolean
}

/** The fare model, served by the API so the estimate and the charge cannot drift apart. */
export interface TaxiConfig {
  minimumFare: number
  pricePerBlock: number
  /** The account fares are paid into. Read, never hardcoded — it is seeded, not fixed. */
  serviceAccountId: number
  tripConceptPrefix: string
}

/**
 * A stop with everything the UI needs. `name` and `code` come from the stop id alone
 * (`_utils/stops.ts`), so they never change between loads. `dist`, `price`, `bearing` and
 * `compass` exist only when the viewer's origin is known: without an origin there is no
 * price to show, and a made-up one is worse than none.
 * `region` comes from the world's real WorldGuard polygons (see `_utils/geo.ts`) and is
 * absent for a stop that sits outside every region.
 */
export interface EnrichedStop extends TaxiStop {
  name: string
  code: string
  region?: string
  dist?: number
  price?: number
  bearing?: number
  compass?: CompassKey
  /** Standing within a few blocks of this stop. */
  here: boolean
  /** The balance is known and does not cover the fare. */
  unaffordable: boolean
}

/**
 * One taxi trip, reconstructed from the StarBank ledger — the taxi has no trip table
 * of its own. Every fare is a transfer whose concept reads `Taxi a <stop>`, so the
 * ledger IS the trip history (see `_utils/trips.ts`).
 */
export interface Trip {
  id: string
  stopId: string
  price: number
  ts: number
}
