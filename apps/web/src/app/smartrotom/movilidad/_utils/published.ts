import { between, type Plan, type PlanPoint } from "@/components/smartrotom/vial"

/** The GPS only goes to published places: a counter or a rental point is reached through the one beside it. */
const BESIDE = 100

export type PublishedPlace = PlanPoint & { name: string }

export function publishedBeside(plan: Plan | null, target: PlanPoint): PublishedPlace | null {
  const near = plan?.places.reduce<PublishedPlace | null>((best, place) => (!best || between(place, target) < between(best, target) ? place : best), null)
  return near && between(near, target) <= BESIDE ? near : null
}
