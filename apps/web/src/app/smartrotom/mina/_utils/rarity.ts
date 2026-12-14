export type MinaRarity = "common" | "uncommon" | "rare" | "epic" | "legendary"

/** Same thresholds as the server (game.service.ts): >=1000 / 500 / 200 / 50. Labels: mina.rarity.* */
export function rarityOf(value: number): MinaRarity {
  if (value >= 1000) return "legendary"
  if (value >= 500) return "epic"
  if (value >= 200) return "rare"
  if (value >= 50) return "uncommon"
  return "common"
}
