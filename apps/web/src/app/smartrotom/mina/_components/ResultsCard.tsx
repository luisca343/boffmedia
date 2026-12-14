"use client"

import type { ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { useMinaUnclaimed } from "../_hooks/queries"
import { clock } from "../_utils/format"
import { claimList } from "../_utils/panels"
import { rarityOf, type MinaRarity } from "../_utils/rarity"
import type { RoundState } from "../_utils/round"
import type { StartBlock } from "../_hooks/useRound"
import { EnergyCells } from "./EnergyCells"
import { ItemIcon } from "./ItemIcon"

export interface ResultsReward {
  id: number
  itemId: string
  name: string
  type: string
  value: number
}

const RAR_CLASS: Record<MinaRarity, string> = { common: "c", uncommon: "u", rare: "r", epic: "e", legendary: "l" }

/** The round's outcome. It takes the tools column, so the wall never moves. */
export function ResultsCard({
  state,
  rewards,
  startBlock,
  remainingMs,
  canPlayAgain,
  onRetrySave,
  onAgain,
  onClaim,
  onMenu,
  leavePop,
}: {
  state: Pick<RoundState, "items" | "end" | "save" | "nFound">
  rewards: readonly ResultsReward[] | undefined
  startBlock: StartBlock | null
  remainingMs: number
  canPlayAgain: boolean
  onRetrySave: () => void
  onAgain: () => void
  onClaim: () => void
  onMenu: () => void
  /** The leave-unsaved popover, rendered inside the Reclamar / Menú row so it opens beside them. */
  leavePop?: ReactNode
}) {
  const t = useTranslations("mina")
  const format = useFormatter()
  const unclaimed = useMinaUnclaimed()

  const { items, end, save, nFound } = state
  const finds = items.filter((it) => it.found).sort((a, b) => a.order - b.order)
  const missed = items.length - finds.length
  const total = finds.reduce((sum, it) => sum + it.value, 0)
  const pending = claimList(unclaimed.data, rewards).total

  const savedLine =
    save === "saving"
      ? t("results.saving")
      : save === "saved"
        ? nFound > 0
          ? t("results.saved", { count: pending })
          : t("results.nothingToSave")
        : t("results.unsaved")

  return (
    <section className="mn-res" aria-label={t("results.label")}>
      <header className="mn-res-h">
        <h2 className="mn-res-title">{end ? t(`results.title.${end}`) : null}</h2>
        <p className="mn-res-sub">{end ? t(`results.sub.${end}`) : null}</p>
      </header>
      <div className="mn-res-body">
        {save === "save-error" && (
          <div className="mn-note bad" role="alert">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />
            </svg>
            <span className="mn-note-t">
              <b>{t("results.saveError.title")}</b>
              <span>{t("results.saveError.text")}</span>
            </span>
            <button type="button" className="mn-btn sm" onClick={onRetrySave}>
              {t("results.retry")}
            </button>
          </div>
        )}
        <div className="mn-res-scroll mn-scroll">
          <ul className="mn-res-list">
            {finds.map((it) => {
              const reward = rewards?.find((r) => r.id === it.id)
              if (!reward) return null
              const rarity = rarityOf(it.value)
              return (
                <li key={it.id} className="mn-res-item">
                  <ItemIcon itemId={reward.itemId} name={reward.name} alt="" />
                  <span className="mn-res-t">
                    <b>{reward.name}</b>
                    <span className={`mn-rar ${RAR_CLASS[rarity]}`}>{t(`rarity.${rarity}`)}</span>
                  </span>
                  <span className="mn-res-p">+{format.number(it.value)}</span>
                </li>
              )
            })}
          </ul>
          {finds.length === 0 && <p className="mn-muted">{t("results.none")}</p>}
          {missed > 0 && (
            <p className="mn-res-miss">
              <span className="mn-q" aria-hidden="true">
                ?
              </span>
              {t("results.missed", { count: missed })}
            </p>
          )}
        </div>
        <div className="mn-res-pin">
          <div className="mn-res-total">
            <span>{t("results.total")}</span>
            <b>{format.number(total)}</b>
          </div>
          <p className="mn-res-saved">{savedLine}</p>
        </div>
      </div>
      <footer className="mn-res-f">
        <EnergyCells compact />
        <button type="button" className="mn-btn pri" onClick={onAgain} disabled={!canPlayAgain}>
          {startBlock === "noEnergy" ? t("results.againNoEnergy", { time: clock(remainingMs) }) : t("results.again")}
        </button>
        <div className="mn-res-row">
          <button type="button" className="mn-btn" onClick={onClaim}>
            {t("results.claim")}
          </button>
          <button type="button" className="mn-btn" onClick={onMenu}>
            {t("results.menu")}
          </button>
          {leavePop}
        </div>
      </footer>
    </section>
  )
}
