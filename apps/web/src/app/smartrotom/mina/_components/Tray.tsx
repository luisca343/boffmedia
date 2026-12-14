"use client"

import type { ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { rarityOf, type MinaRarity } from "../_utils/rarity"
import type { RoundItem } from "../_utils/round"

/** What the tray needs of a reward-table row. */
export interface TrayReward {
  id: number
  itemId: string
  name: string
  value: number
}

const RAR_CLASS: Record<MinaRarity, string> = { common: "c", uncommon: "u", rare: "r", epic: "e", legendary: "l" }

/**
 * One slot per item the wall generated (3-5), filled in the order they were found, plus the
 * found/K count and the running score. Below 560 px of height the stylesheet shows icons only.
 */
export function Tray({
  items,
  rewards,
  score,
  renderIcon,
}: {
  items: readonly RoundItem[]
  rewards: readonly TrayReward[] | undefined
  score: number
  /** The item art (ItemIcon), passed in by the dig screen. */
  renderIcon: (reward: TrayReward) => ReactNode
}) {
  const t = useTranslations("mina")
  const format = useFormatter()
  const found = items.filter((it) => it.found).sort((a, b) => a.order - b.order)

  return (
    <aside className="mn-tray" aria-label={t("dig.tray.label")}>
      <div className="mn-side-h">
        <span>{t("dig.tray.label")}</span>
        <b>
          {found.length}/{items.length}
        </b>
      </div>
      <ul className="mn-slots">
        {items.map((_, k) => {
          const it = found[k]
          const reward = it ? rewards?.find((r) => r.id === it.id) : undefined
          if (!it || !reward) {
            return (
              <li key={k} className="mn-slot">
                <span className="mn-q" aria-hidden="true">
                  ?
                </span>
                <span className="mn-slot-t mn-muted">{t("dig.tray.empty")}</span>
              </li>
            )
          }
          const rarity = rarityOf(it.value)
          return (
            <li key={k} className="mn-slot got">
              {renderIcon(reward)}
              <span className="mn-slot-t">
                <b>{reward.name}</b>
                <span className={`mn-rar ${RAR_CLASS[rarity]}`}>{t(`rarity.${rarity}`)}</span>
                <span className="mn-slot-p">+{format.number(it.value)}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <div className="mn-score">
        <span>{t("dig.tray.points")}</span>
        <b>{format.number(score)}</b>
      </div>
    </aside>
  )
}
