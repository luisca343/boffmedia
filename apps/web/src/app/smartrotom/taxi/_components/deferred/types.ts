import type { IconName } from "../ui"

/**
 * Shapes for surfaces the API cannot feed yet.
 *
 * Everything in `deferred/` is fully built but rendered nowhere in the live app — it
 * appears only in the component showcase, marked as deferred. The moment an endpoint
 * exists these components drop straight into the app; until then, showing them would
 * mean inventing events, discounts and player counts that do not exist. Registered in
 * `docs/smartrotom/deferred/README.md`.
 */

export type EventType = "gym" | "market" | "raid" | "social" | "boss"

export interface TaxiEvent {
  id: string
  stopId: string
  type: EventType
  title: string
  sub: string
  /** Minutes until it ends — drives the countdown. */
  endsInMin: number
  hot?: boolean
}

/**
 * Event hues: `color` is the identity hex and is only ever a FILL (the icon tile gradient).
 * Anything read as text uses `tag`, which resolves the per-theme `--tx-ev-*` ink on its 16%
 * tint, so it clears 4.5:1 in both themes. `tileInk` is the glyph ink on the tile: the
 * dark on-accent ink on every hue (white fell under 3:1 on violet, rose and pink in the light theme).
 * `labelKey` is a key id under `taxi.eventTypes` — never copy.
 */
export const EVENT_META: Record<
  EventType,
  { labelKey: EventType; icon: IconName; color: string; tag: string; tileInk: string }
> = {
  gym: { labelKey: "gym", icon: "swords", color: "#a78bfa", tag: "bg-tx-ev-gym/[0.16] text-tx-ev-gym", tileInk: "text-tx-on-accent" },
  market: { labelKey: "market", icon: "tag", color: "#fbbf24", tag: "bg-tx-ev-market/[0.16] text-tx-ev-market", tileInk: "text-tx-on-accent" },
  raid: { labelKey: "raid", icon: "flame", color: "#fb7185", tag: "bg-tx-ev-raid/[0.16] text-tx-ev-raid", tileInk: "text-tx-on-accent" },
  social: { labelKey: "social", icon: "partyPop", color: "#22d3ee", tag: "bg-tx-ev-social/[0.16] text-tx-ev-social", tileInk: "text-tx-on-accent" },
  boss: { labelKey: "boss", icon: "skull", color: "#f472b6", tag: "bg-tx-ev-boss/[0.16] text-tx-ev-boss", tileInk: "text-tx-on-accent" },
}

export interface PartyMember {
  id: string
  name: string
  initials: string
  online: boolean
}

export interface RiderTier {
  id: string
  name: string
  min: number
  discount: number
  color: string
}

export interface Achievement {
  id: string
  name: string
  desc: string
  icon: IconName
  done?: boolean
  progress?: number
  goal?: number
}

export interface CoinPackage {
  id: string
  coins: number
  bonus: number
  price: string
  tag?: string
}
