"use client"

import { useTranslations } from "next-intl"
import type { ObjetoStack } from "../../_utils/inventory"
import { Button, Icon, Panel } from "../../_components/ui"
import { ItemTile } from "./ItemTile"

export interface CollectionGridProps {
  stacks: ObjetoStack[]
  /** Stacks after filtering: 0 with a non-empty collection means "no matches". */
  matches: number
  /** Stacks before filtering: 0 means the player has opened nothing yet. */
  owned: number
  nameOf: (stack: ObjetoStack) => string
  onSelect: (stack: ObjetoStack) => void
  onClear: () => void
  page: number
  pageCount: number
  onPrevious: () => void
  onNext: () => void
  /** Keys of the stacks marked for delivery. */
  marked: ReadonlySet<string>
  onToggleMark: (stack: ObjetoStack) => void
}

/** The Objetos grid: stack cards, the empty state, the no-match state and paging. */
export function CollectionGrid({
  stacks,
  matches,
  owned,
  nameOf,
  onSelect,
  onClear,
  page,
  pageCount,
  onPrevious,
  onNext,
  marked,
  onToggleMark,
}: CollectionGridProps) {
  const t = useTranslations("arcade")

  if (owned === 0) {
    return (
      <Panel tone="deep" className="text-center">
        <h2 className="font-ar-display text-[18px] font-normal text-ar-ink">{t("coleccion.grid.emptyTitle")}</h2>
        <p className="mx-auto mt-2 max-w-[24rem] font-ar text-[15px] text-ar-dim">{t("coleccion.grid.emptyBody")}</p>
        <Button variant="accent" size="md" href="/smartrotom/arcade/loot" icon={<Icon.Box s={16} />} className="mt-4">
          {t("coleccion.grid.goToBoxes")}
        </Button>
      </Panel>
    )
  }

  if (matches === 0) {
    return (
      <Panel tone="deep" className="text-center">
        <h2 className="font-ar-display text-[18px] font-normal text-ar-ink">{t("coleccion.grid.noMatchTitle")}</h2>
        <p className="mt-2 font-ar text-[15px] text-ar-dim">{t("coleccion.grid.noMatchBody")}</p>
        <Button variant="neutral" size="md" onClick={onClear} className="mt-4">
          {t("coleccion.grid.clear")}
        </Button>
      </Panel>
    )
  }

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3.5 arq-699:grid-cols-2 arq-699:gap-2">
        {stacks.map((stack) => (
          <li key={stack.key} className="flex min-w-0 flex-col">
            <ItemTile
              stack={stack}
              name={nameOf(stack)}
              onClick={() => onSelect(stack)}
              marked={marked.has(stack.key)}
              onToggleMark={stack.deliverable && stack.remaining > 0 ? () => onToggleMark(stack) : undefined}
            />
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <Button
            variant="neutral"
            size="sm"
            icon={<Icon.Chevron s={12} dir="left" />}
            onClick={onPrevious}
            disabled={page === 0}
          >
            {t("coleccion.grid.prev")}
          </Button>
          <span className="font-ar-mono text-[12px] tabular-nums text-ar-dim">
            {t("coleccion.grid.page", { current: page + 1, total: pageCount })}
          </span>
          <Button
            variant="neutral"
            size="sm"
            iconRight={<Icon.Chevron s={12} />}
            onClick={onNext}
            disabled={page >= pageCount - 1}
          >
            {t("coleccion.grid.next")}
          </Button>
        </div>
      )}
    </>
  )
}
