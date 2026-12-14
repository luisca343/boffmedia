"use client"

import { memo, useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { ASSET, staticAsset } from "@/lib/assets"
import { COLS, ROWS, aimCells, type RoundState } from "../_utils/round"

/** Wall tile per layer count (0 = cleared, transparent). Literal lookup, no atlas. */
const MURO = [0, 1, 2, 3, 4, 5, 6].map((n) => staticAsset(ASSET.smartrotom.img, "apps/mina/gui", `muro${n}.png`))
export const muroSrc = (layers: number) => MURO[Math.max(0, Math.min(6, layers))]

/** What the wall needs of a reward-table row. */
export interface WallReward {
  id: number
  itemId: string
  name: string
  value: number
}

const ROW_INDEXES = Array.from({ length: ROWS }, (_, y) => y)
const COL_INDEXES = Array.from({ length: COLS }, (_, x) => x)

interface CellProps {
  idx: number
  layers: number
  /** 0 = none, 1 = centre, 2 = orthogonal, 3 = diagonal. */
  aim: 0 | 1 | 2 | 3
  /** "" | "hA" | "hB": which hit flash to play (alternates so it restarts every strike). */
  hit: "" | "hA" | "hB"
  over: boolean
  /** Roving tabindex: only one cell is a tab stop. */
  tab: boolean
  onStrike: (idx: number) => void
  onAim: (idx: number | null) => void
  onFocusCell: (idx: number) => void
}

const Cell = memo(function Cell({ idx, layers, aim, hit, over, tab, onStrike, onAim, onFocusCell }: CellProps) {
  const t = useTranslations("mina.dig")
  const row = Math.floor(idx / COLS) + 1
  const col = (idx % COLS) + 1
  const label = layers > 0 ? t("cell", { row, col, layers }) : t("cellCleared", { row, col })
  const cls = `mn-c${aim ? ` a${aim}` : ""}${hit ? ` ${hit}` : ""}`

  return (
    <button
      type="button"
      className={cls}
      data-i={idx}
      style={layers > 0 ? { backgroundImage: `url(${MURO[layers]})` } : undefined}
      aria-label={label}
      aria-disabled={over || undefined}
      tabIndex={tab ? 0 : -1}
      onClick={() => {
        if (!over) onStrike(idx)
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") onAim(idx)
      }}
      onFocus={(e) => {
        onFocusCell(idx)
        if (e.currentTarget.matches(":focus-visible")) onAim(idx)
      }}
      onBlur={() => onAim(null)}
    />
  )
})

/**
 * The 18x10 wall: the item layer sits under a grid of real buttons, so a find shows through as
 * its cells clear. The item art comes from `renderItem` (ItemIcon), keeping this module art-free.
 */
export function Wall({
  state,
  rewards,
  toast,
  onStrike,
  renderItem,
  children,
}: {
  state: Pick<RoundState, "phase" | "end" | "cells" | "items" | "tool" | "hits" | "tick" | "lastFound">
  rewards: readonly WallReward[] | undefined
  toast: { rewardId: number; tick: number } | null
  onStrike: (idx: number) => void
  /** Item art for a reward; `shadow` is true for the ones the round missed. */
  renderItem: (reward: WallReward, shadow: boolean) => ReactNode
  /** Overlays that belong on the wall's frame (the «Bajando a la mina…» veil). */
  children?: ReactNode
}) {
  const t = useTranslations("mina.dig")
  const format = useFormatter()
  const { phase, end, cells, items, tool, hits, tick, lastFound } = state
  const playing = phase === "play"
  const over = phase === "end"

  const [aimIdx, setAimIdx] = useState<number | null>(null)
  const [tabIdx, setTabIdx] = useState(0)
  const gridRef = useRef<HTMLDivElement>(null)

  // Always read the latest handler without re-creating the one the 180 cells hold.
  const strikeRef = useRef(onStrike)
  strikeRef.current = onStrike
  const strike = useCallback((idx: number) => strikeRef.current(idx), [])

  // Derived, not stored: the aim set is rebuilt only when the aimed cell or the tool changes.
  const aimMap = useMemo(() => {
    const m = new Map<number, 1 | 2 | 3>()
    if (aimIdx !== null && playing) for (const a of aimCells(aimIdx, tool)) m.set(a.index, a.level)
    return m
  }, [aimIdx, tool, playing])
  const hitSet = useMemo(() => new Set(hits), [hits])
  const hitCls = tick % 2 ? "hA" : "hB"

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const dx = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
    const dy = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
    if (!dx && !dy) return
    const cur = Number((e.target as HTMLElement).dataset.i)
    if (Number.isNaN(cur)) return
    const x = Math.min(COLS - 1, Math.max(0, (cur % COLS) + dx))
    const y = Math.min(ROWS - 1, Math.max(0, Math.floor(cur / COLS) + dy))
    e.preventDefault()
    gridRef.current?.querySelector<HTMLElement>(`[data-i="${y * COLS + x}"]`)?.focus()
  }

  const toastReward = toast ? rewards?.find((r) => r.id === toast.rewardId) : undefined
  const latest = new Set(playing ? lastFound : [])

  return (
    <div className={`mn-wall${over ? " over" : ""}${over && end === "collapse" ? " fall" : ""}`} onPointerLeave={() => setAimIdx(null)}>
      <div className="mn-items">
        {items.map((it) => {
          const reward = rewards?.find((r) => r.id === it.id)
          if (!reward) return null
          const shadow = over && !it.found
          return (
            <span
              key={`${it.id}-${it.x}-${it.y}`}
              className={`mn-item${shadow ? " shadow" : ""}${it.found && latest.has(it.id) ? " shine" : ""}`}
              style={{ left: `${(it.x / COLS) * 100}%`, top: `${(it.y / ROWS) * 100}%`, width: `${(it.w / COLS) * 100}%`, height: `${(it.h / ROWS) * 100}%` }}
            >
              {renderItem(reward, shadow)}
            </span>
          )
        })}
      </div>
      <div className="mn-grid" role="group" aria-label={t("wallLabel")} ref={gridRef} onKeyDown={onKeyDown}>
        {cells.length === COLS * ROWS &&
          ROW_INDEXES.map((y) => (
            <div className="mn-row" key={y}>
              {COL_INDEXES.map((x) => {
                const idx = y * COLS + x
                return (
                  <Cell
                    key={idx}
                    idx={idx}
                    layers={cells[idx]}
                    aim={aimMap.get(idx) ?? 0}
                    hit={hitSet.has(idx) ? hitCls : ""}
                    over={over}
                    tab={idx === tabIdx}
                    onStrike={strike}
                    onAim={setAimIdx}
                    onFocusCell={setTabIdx}
                  />
                )
              })}
            </div>
          ))}
      </div>
      <div role="status">
        {toast && toastReward && (
          <div className="mn-toast" key={toast.tick}>
            {renderItem(toastReward, false)}
            <span>{t("toast", { name: toastReward.name, points: format.number(toastReward.value) })}</span>
          </div>
        )}
      </div>
      {children}
    </div>
  )
}
