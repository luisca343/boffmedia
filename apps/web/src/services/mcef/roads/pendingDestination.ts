/**
 * The private destination carried from Garaje to GPS. Lives only in this module: no URL, no
 * storage, no telemetry. A reload drops it, which is the intended behaviour (reselect).
 * A vehicle destination holds the session-scoped `ref` and the model name, never coordinates.
 */
export type PendingRoadDestination =
  | { kind: "vehicle"; ref: string; label: string }
  | { kind: "place"; label: string; x: number; z: number }

let pending: PendingRoadDestination | null = null

export function setPendingRoadDestination(next: PendingRoadDestination): void {
  pending = { ...next }
}

/** Non-destructive read. GPS clears it once the destination has been selected. */
export function peekPendingRoadDestination(): PendingRoadDestination | null {
  return pending ? { ...pending } : null
}

export function clearPendingRoadDestination(): void {
  pending = null
}
