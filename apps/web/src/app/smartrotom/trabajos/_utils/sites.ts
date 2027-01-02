import { between, type Plan, type PlanPoint } from "@/components/smartrotom/vial"

/** «puerto-wingull/a» or «puertoa» is how the server names a place; the player reads «Puerto Wingull A» or «Puerto A». */
export function siteName(id: string): string {
  return id
    .replace(/^(puerto)([a-z])$/i, "$1 $2")
    .split(/[\s/_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(" ")
}

export type Published = PlanPoint & { name: string }

/** A depot stands inside its town, never farther than this from the sign of the town. */
const TOWN = 400

/**
 * Where the GPS can take the player to reach a place of work. It only knows published places: the town of the same
 * name first, then the one whose ground the depot stands on. Null is honest: there is no way to send them there.
 */
export function publishedFor(plan: Plan | null, site: string, at: PlanPoint | null): Published | null {
  const places = plan?.places ?? []
  const name = siteName(site)
  const same = places.find((p) => p.name.localeCompare(name, "es", { sensitivity: "base" }) === 0)
  if (same) return same
  if (!at) return null
  const near = places.reduce<Published | null>((best, p) => (!best || between(p, at) < between(best, at) ? p : best), null)
  return near && between(near, at) <= TOWN ? near : null
}
