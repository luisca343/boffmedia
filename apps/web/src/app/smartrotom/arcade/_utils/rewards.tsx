import type { useTranslations } from "next-intl"
import type { DailyRewardItem } from "@boffmedia/shared"
import { getItemName } from "@/lib/intlUtils"
import { ItemArt, artKindOf, type ArtKind } from "../_components/ItemArt"
import type { ArTone } from "../_components/ui"
import { prizeLanding, type PrizeLanding } from "./claim"

export interface RewardView {
  /** What the window says: the prize's name. */
  label: string
  /** Which hue the prize wears. Keyed off the reward TYPE: the API has no
   *  per-day rarity, and inventing one would be fabricating data. */
  tone: ArTone
  /** Which of the four kinds of picture it is (box, Pokémon, item, money). */
  kind: ArtKind
  /** Where it lands once collected (Cajas, Objetos or the Starbank). */
  landing: PrizeLanding
  /** The artwork: the real sprite where one exists, the coin glyph for money. */
  art: React.ReactNode
}

/** `type` is a free string server-side; the generated union is stale, so widen it. */
const kind = (reward: Pick<DailyRewardItem, "type">) => String(reward.type).toLowerCase()

const TYPE_TONE: Record<string, ArTone> = {
  money: "amber",
  currency: "amber",
  box: "violet",
  crate: "violet",
  item: "lime",
  pokemon: "cyan",
}

export const rewardTone = (reward: Pick<DailyRewardItem, "type">): ArTone =>
  TYPE_TONE[kind(reward)] ?? "cyan"

/** True when the reward is a *thing* (named, 1×) rather than a quantity. */
export const isNamedReward = (reward: Pick<DailyRewardItem, "type">) =>
  ["item", "crate", "box", "pokemon"].includes(kind(reward))

export function rewardView(
  reward: DailyRewardItem,
  /** The `arcade` translator. Reward keys are resolved at runtime, so it is passed in. */
  t: ReturnType<typeof useTranslations<"arcade">>,
  /** The root translator: item and Pokémon names live in the root `items.*`
   *  and `pokedex.pixelmon_*` namespaces, not under `arcade`. */
  names: (key: string) => string,
  size = 36,
): RewardView {
  const type = kind(reward)
  const tone = rewardTone(reward)
  const landing = prizeLanding(type)

  if (isNamedReward(reward) && reward.description) {
    const artKind = artKindOf(type)
    return {
      label: getItemName(names, reward.description, type),
      tone,
      kind: artKind,
      landing,
      art: <ItemArt kind={artKind} itemId={reward.description} size={size} />,
    }
  }

  // A quantity reward: money has no sprite, so it gets the coin glyph.
  return {
    label: t("rewards.money", { amount: reward.amount ?? 0 }),
    tone,
    kind: "money",
    landing,
    art: <ItemArt kind="money" size={size} />,
  }
}
