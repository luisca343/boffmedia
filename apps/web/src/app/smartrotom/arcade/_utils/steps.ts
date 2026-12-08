export type StepId = "claim" | "play" | "open" | "deliver"

export interface Step {
  id: StepId
  done: boolean
  /** Boxes to open / units to deliver, for the steps that carry a count. */
  count?: number
}

export interface StepsInput {
  signedIn: boolean
  canClaim: boolean
  boxesOwned: number
  deliverable: number
}

/**
 * The four steps of the daily loop. Juega is never done: there is no record of
 * having played today, and none is invented. `current` is the next actionable
 * step: claim first (or sign in), then boxes, then deliveries, else play.
 */
export function deriveSteps({ signedIn, canClaim, boxesOwned, deliverable }: StepsInput): {
  steps: Step[]
  current: StepId
} {
  const steps: Step[] = [
    { id: "claim", done: signedIn && !canClaim },
    { id: "play", done: false },
    { id: "open", done: signedIn && boxesOwned <= 0, count: signedIn ? boxesOwned : undefined },
    { id: "deliver", done: signedIn && deliverable <= 0, count: signedIn ? deliverable : undefined },
  ]

  let current: StepId = "play"
  if (!signedIn || canClaim) current = "claim"
  else if (boxesOwned > 0) current = "open"
  else if (deliverable > 0) current = "deliver"

  return { steps, current }
}
