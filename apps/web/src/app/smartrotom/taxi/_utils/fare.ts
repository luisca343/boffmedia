import type { TaxiConfig } from "../_types"

/**
 * The estimate shown before boarding. **The server decides what is actually charged**:
 * `apps/api/src/api/smartrotom/taxi/fare.ts` recomputes it from the player's live
 * position, and `GET /smartrotom/taxi/config` serves the same numbers this reads. Until
 * the config has loaded there is no fare model, and the callers show «— ¥».
 */
export function priceFor(dist: number, cfg: TaxiConfig): number {
  return Math.ceil(cfg.minimumFare + dist * cfg.pricePerBlock)
}

/** What a fare is made of — shown line by line before the player pays. */
export function fareLines(dist: number, cfg: TaxiConfig) {
  const total = priceFor(dist, cfg)
  return { base: cfg.minimumFare, distanceFare: total - cfg.minimumFare, dist, total }
}

/**
 * How far the balance reaches, in blocks. `null` when it does not even cover the boarding
 * fare, so there is no ring to draw.
 */
export function reachRadius(balance: number, cfg: TaxiConfig): number | null {
  if (balance <= cfg.minimumFare) return null
  return (balance - cfg.minimumFare) / cfg.pricePerBlock
}

/** The fare a ring of radius `r` blocks stands for. */
export function ringFare(r: number, cfg: TaxiConfig): number {
  return Math.ceil(cfg.minimumFare + r * cfg.pricePerBlock)
}
