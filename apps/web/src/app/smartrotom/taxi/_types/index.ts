import type { TaxiStop } from "@boffmedia/shared"
import type { StopEvent } from "../_utils/events"
import type { CompassKey } from "../_utils/geo"

/** A point on the X/Z plane. Y never matters: the fare only pays for ground travel. */
export interface Position {
  x: number
  z: number
}

/** What `POST /smartrotom/taxi/trip` answers, and the fare model `GET /taxi/config` serves. */
export type { TaxiConfig, TripResult } from "@boffmedia/shared"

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
  /** A live hunt whose zone is nearest to this stop (the one closing first). */
  event?: StopEvent
}
