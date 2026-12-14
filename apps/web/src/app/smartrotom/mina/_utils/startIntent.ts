/**
 * "The player asked to start a round" — a module-level store that survives client navigation
 * (menu -> /jugar) and is empty after a reload, so a cold load of /jugar never spends energy.
 * In memory only, on purpose.
 */

export type MinaRefusal = "noEnergy" | "failed"

let nonceCounter = 0
let pending: number | null = null
let started: number | null = null
let refusal: MinaRefusal | null = null

/** Records the intent and returns its nonce. A newer request replaces an unstarted older one. */
export function requestStart(): number {
  nonceCounter += 1
  pending = nonceCounter
  return pending
}

/** The nonce waiting to be played, or null (none asked, or already started). */
export function pendingStart(): number | null {
  return pending !== null && pending !== started ? pending : null
}

/** Marks the nonce as played so a double effect or a double click cannot play it twice. */
export function markStarted(nonce: number): void {
  started = nonce
  if (pending === nonce) pending = null
}

/** Drops an unstarted request, so leaving /jugar (e.g. from «Gira el móvil») and coming back
 * with browser Forward cannot spend energy without a new press of Jugar. */
export function cancelStart(): void {
  pending = null
}

export function setRefusal(kind: MinaRefusal): void {
  refusal = kind
}

/** Reads the refusal once: the menu shows its note a single time. */
export function takeRefusal(): MinaRefusal | null {
  const kind = refusal
  refusal = null
  return kind
}
