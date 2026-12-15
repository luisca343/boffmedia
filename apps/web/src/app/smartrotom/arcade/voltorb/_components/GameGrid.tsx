"use client"

import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { Skeleton } from "../../_components/ui"
import type { Cell, RowColInfo } from "../types"
import CellComponent from "./Cell"
import HintCell from "./HintCell"
import BombBurst from "./VoltorbIcon"

interface GameGridProps {
  grid: Cell[][]
  rowInfo: RowColInfo[]
  colInfo: RowColInfo[]
  /** The card a bomb was found on, if the round was lost in this visit. */
  hit: { row: number; col: number } | null
  /** The round is over: the cards are only to be looked at. */
  over: boolean
  memo: boolean
  onCellClick: (row: number, col: number) => void
  onToggleMemo: () => void
  /** Keyboard 0-3 on the focused card: write that note, memo on or not. */
  onMarkKey: (row: number, col: number, mark: number) => void
}

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/**
 * The board: 5x5 cards, a marker at the end of every row and at the foot of every column,
 * and the key to the two figures. Arrows move between cards, Enter or Space flips, M
 * switches the memo and 0-3 write a note on the focused card.
 */
export default function GameGrid({ grid, rowInfo, colInfo, hit, over, memo, onCellClick, onToggleMemo, onMarkKey }: GameGridProps) {
  const t = useTranslations("arcade")
  const boardRef = useRef<HTMLDivElement>(null)
  // Roving tabindex: the board is one Tab stop, on the card that was focused last.
  const [active, setActive] = useState({ row: 0, col: 0 })

  function handleFocus(e: FocusEvent<HTMLDivElement>) {
    const { row, col } = (e.target as HTMLElement).dataset
    if (row === undefined || col === undefined) return
    setActive({ row: Number(row), col: Number(col) })
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target as HTMLElement
    if (target.dataset.row === undefined) return
    const row = Number(target.dataset.row)
    const col = Number(target.dataset.col)

    const move = MOVES[e.key]
    if (move) {
      const nextRow = row + move[0]
      const nextCol = col + move[1]
      if (nextRow < 0 || nextCol < 0 || nextRow >= grid.length || nextCol >= (grid[0]?.length ?? 0)) return
      e.preventDefault()
      boardRef.current?.querySelector<HTMLElement>(`[data-row="${nextRow}"][data-col="${nextCol}"]`)?.focus()
      return
    }
    if (over) return
    if (e.key === "m" || e.key === "M") {
      onToggleMemo()
    } else if (e.key >= "0" && e.key <= "3") {
      e.preventDefault()
      onMarkKey(row, col, Number(e.key))
    }
  }

  if (grid.length === 0) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t("common.loading")}</span>
        <Skeleton className="aspect-square w-full rounded-xl" />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,1fr)] gap-2 arq-699:gap-[5px]">
      <div
        ref={boardRef}
        role="group"
        aria-label={t("voltorb.boardLabel")}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        className="grid grid-cols-5 gap-2 arq-699:gap-[5px]"
      >
        {grid.map((cells, rowIndex) =>
          cells.map((cell, colIndex) => (
            <CellComponent
              key={`${rowIndex}-${colIndex}`}
              cell={cell}
              rowIndex={rowIndex}
              colIndex={colIndex}
              hit={hit?.row === rowIndex && hit.col === colIndex}
              over={over}
              memo={memo}
              tabIndex={active.row === rowIndex && active.col === colIndex ? 0 : -1}
              onClick={() => onCellClick(rowIndex, colIndex)}
            />
          )),
        )}
      </div>

      <div className="grid grid-rows-5 gap-2 arq-699:gap-[5px]">
        {rowInfo.map((info, i) => (
          <HintCell key={i} info={info} label={t("voltorb.rowLabel", { index: i + 1 })} />
        ))}
      </div>

      <div className="grid grid-cols-5 gap-2 arq-699:gap-[5px]">
        {colInfo.map((info, i) => (
          <HintCell key={i} info={info} label={t("voltorb.columnLabel", { index: i + 1 })} square />
        ))}
      </div>

      <div
        aria-hidden
        className="flex min-w-0 flex-col items-center justify-center gap-1 font-ar-mono text-[10.5px] text-[#e2c9a0] arq-699:text-[9px]"
      >
        <span>{t("voltorb.legendSum")}</span>
        <span className="flex items-center gap-[3px]">
          <BombBurst className="h-2.5 w-2.5 text-[#ff8a75]" />
          {t("voltorb.legendBombs")}
        </span>
      </div>
    </div>
  )
}
