import type { StarBankTransaction } from "@boffmedia/shared"
import type { Trip } from "../_types"

/** The concept every taxi fare is written to the ledger with — see `useTakeTrip`. */
export const TRIP_CONCEPT_PREFIX = "Taxi a "

/**
 * Trips, reconstructed from the StarBank ledger.
 *
 * The taxi keeps no trip table: a trip IS the transfer that paid for it. Every fare is
 * written with the concept `Taxi a <stop>` and paid INTO the taxi's service account, so
 * those two facts together recover the whole travel history — destination, price and
 * when. This is what makes the passport real rather than seeded.
 *
 * Direction is read off `to`, NOT off `isPayer`: the entity declares `isPayer`, but
 * `GET /starbank/transactions/user/:uuid` does not populate it (verified against the
 * live API — every row comes back without the field). Filtering on it silently matched
 * nothing and the passport always read zero.
 *
 * `serviceAccountId` comes from `GET /smartrotom/taxi/config`, because the account is a
 * seeded row whose id the database assigns. Callers that have no reason to fetch it (the
 * pasaporte's bitácora) may omit it and match on the concept alone.
 */
export function tripsFromTransactions(
  transactions: StarBankTransaction[],
  serviceAccountId?: number,
): Trip[] {
  return transactions
    .filter(
      (tx) =>
        (serviceAccountId === undefined || tx.to === serviceAccountId) &&
        tx.reason?.startsWith(TRIP_CONCEPT_PREFIX),
    )
    .map((tx, i) => {
      const ts = new Date(tx.date).getTime()
      return {
        id: `${tx.date}-${i}`,
        stopId: tx.reason.slice(TRIP_CONCEPT_PREFIX.length),
        price: tx.amount,
        ts: Number.isFinite(ts) ? ts : 0,
      }
    })
    .sort((a, b) => b.ts - a.ts)
}

/** The last `n` distinct destinations, newest first. `trips` is already newest-first. */
export function recentStopIds(trips: Trip[], n: number): string[] {
  const seen: string[] = []
  for (const trip of trips) {
    if (!seen.includes(trip.stopId)) seen.push(trip.stopId)
    if (seen.length >= n) break
  }
  return seen
}
