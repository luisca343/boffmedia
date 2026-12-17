/**
 * Stale-response guard. Each request takes a token; only the latest token may write its answer.
 * A selection that was replaced (or cleared) cancels the answers still in flight.
 */
export function createRequestGate() {
  let latest = 0
  return {
    next(): number {
      latest += 1
      return latest
    },
    isCurrent(token: number): boolean {
      return token === latest
    },
    cancel(): void {
      latest += 1
    },
  }
}
