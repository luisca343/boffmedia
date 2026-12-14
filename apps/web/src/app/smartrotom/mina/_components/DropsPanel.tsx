"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useMinaAccount, useMinaHistory, useMinaRewards } from "../_hooks/queries"
import { oddsShare } from "../_utils/format"
import { dropsView, foundCounts } from "../_utils/panels"
import type { MinaRarity } from "../_utils/rarity"
import { rarityOf } from "../_utils/rarity"
import { ItemIcon } from "./ItemIcon"
import { PanelError, PanelLoading, PanelShell } from "./PanelShell"

const RARITY_CLASS: Record<MinaRarity, string> = {
  common: "mn-rar c",
  uncommon: "mn-rar u",
  rare: "mn-rar r",
  epic: "mn-rar e",
  legendary: "mn-rar l",
}

/** The guide to every object hidden in the wall, with the player's marks when they can be read. */
export function DropsPanel() {
  const t = useTranslations("mina")
  const fmt = useFormat()
  const account = useMinaAccount()
  const rewards = useMinaRewards()
  const history = useMinaHistory()

  const [chip, setChip] = useState<string | null>(null)
  const [selected, setSelected] = useState<number | null>(null)

  const table = rewards.data
  const view = useMemo(() => dropsView(table, chip, selected), [table, chip, selected])
  const counts = useMemo(() => foundCounts(history.data), [history.data])
  const total = useMemo(() => (table ?? []).reduce((sum, r) => sum + r.value, 0), [table])

  // Marks need the player's whole history. Signed out, unlinked, or a failed history = the bare guide.
  const marks = account.state === "ready" && history.isSuccess
  const bare = account.state === "signedOut" || account.state === "unlinked" || (account.state === "ready" && history.isError)

  const foundTotal = (table ?? []).filter((r) => (counts[r.itemId] ?? 0) > 0).length

  const odds = (value: number) =>
    t("drops.odds", {
      share: new Intl.NumberFormat(fmt.intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(oddsShare(value, total)),
    })

  let summary = t("drops.summary.loading")
  if (table) {
    if (marks) summary = t("drops.summary.found", { found: foundTotal, total: table.length })
    else if (bare) summary = t("drops.summary.signedOut", { total: table.length })
  }

  let body: React.ReactNode
  if (rewards.isPending) {
    body = <PanelLoading />
  } else if (rewards.isError || !table) {
    body = <PanelError onRetry={() => void rewards.refetch()} />
  } else {
    body = (
      <>
        {marks ? (
          <div
            className="mn-prog"
            role="progressbar"
            aria-label={t("drops.progressAria")}
            aria-valuemin={0}
            aria-valuemax={table.length}
            aria-valuenow={foundTotal}
          >
            <span style={{ width: `${table.length ? (foundTotal / table.length) * 100 : 0}%` }} />
          </div>
        ) : null}
        <div className="mn-filters" role="group" aria-label={t("drops.filtersLabel")}>
          <button type="button" className={chip === null ? "mn-chip on" : "mn-chip"} aria-pressed={chip === null} onClick={() => setChip(null)}>
            {t("drops.all")}
            <span className="mn-chip-n">{table.length}</span>
          </button>
          {view.types.map((type) => (
            <button
              key={type.type}
              type="button"
              className={chip === type.type ? "mn-chip on" : "mn-chip"}
              aria-pressed={chip === type.type}
              onClick={() => setChip(type.type)}
            >
              {type.type}
              <span className="mn-chip-n">{type.count}</span>
            </button>
          ))}
        </div>
        <div className="mn-drops">
          {view.listed.map((r) => {
            const n = counts[r.itemId] ?? 0
            const on = r.id === view.selectedId
            const cls = ["mn-drop", on ? "on" : "", marks && n === 0 ? "no" : ""].filter(Boolean).join(" ")
            return (
              <button key={r.id} type="button" className={cls} aria-pressed={on} title={r.name} onClick={() => setSelected(r.id)}>
                <ItemIcon itemId={r.itemId} name={r.name} alt="" />
                <span className="mn-drop-n">{r.name}</span>
                <span className="mn-drop-o">{odds(r.value)}</span>
                {marks ? <span className="mn-drop-f">{n > 0 ? t("drops.found", { count: fmt.number(n) }) : t("drops.notFound")}</span> : null}
              </button>
            )
          })}
        </div>
      </>
    )
  }

  const sel = table?.find((r) => r.id === view.selectedId)
  const footer = sel ? (
    <div className="mn-detail">
      <ItemIcon itemId={sel.itemId} name={sel.name} alt="" />
      <div className="mn-detail-main">
        <b className="mn-detail-n">{sel.name}</b>
        <span className="mn-detail-tags">
          <span className="mn-tag">{sel.type}</span>
          <span className={RARITY_CLASS[rarityOf(sel.value)]}>{t(`rarity.${rarityOf(sel.value)}`)}</span>
        </span>
      </div>
      <dl className="mn-facts">
        <div>
          <dt>{t("drops.detail.odds")}</dt>
          <dd>{odds(sel.value)}</dd>
        </div>
        <div>
          <dt>{t("drops.detail.sizeLabel")}</dt>
          <dd>{t("drops.detail.size", { w: sel.width, h: sel.height })}</dd>
        </div>
        <div>
          <dt>{t("drops.detail.points")}</dt>
          <dd>{fmt.number(sel.value)}</dd>
        </div>
        {marks ? (
          <div>
            <dt>{t("drops.detail.found")}</dt>
            <dd>{(counts[sel.itemId] ?? 0) > 0 ? t("drops.detail.times", { count: counts[sel.itemId] }) : t("drops.detail.never")}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  ) : undefined

  return (
    <PanelShell panel="drops" summary={summary} footer={footer}>
      {body}
    </PanelShell>
  )
}
