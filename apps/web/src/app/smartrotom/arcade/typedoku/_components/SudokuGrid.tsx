"use client"

import { Fragment, useEffect, useRef, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { boardKeyAction, type BoardKeyAction } from "../_utils/keys"
import { TYPES, TYPE_SKIN, type Cell } from "../_utils/sudoku"

export interface SudokuGridProps {
  grid: Cell[][]
  selectedCell: [number, number] | null
  /** Focus and click both select: the cell under the cursor is the selected one. */
  onCellClick: (row: number, col: number) => void
  /** A key the board owns. The board never sees keys it does not own. */
  onKeyAction: (action: BoardKeyAction) => void
}

const typeNumber = (type: string) => TYPES.indexOf(type) + 1

/**
 * The 9×9 board, drawn as nine 3×3 boxes so the box borders read without extra
 * rules. It is one tab stop (roving tabindex): arrows move inside it, Tab leaves
 * it. Keyboard shortcuts live on this element's `onKeyDown`, so they only act
 * while focus is on the board — never on the page around it.
 *
 * Cells are 40px from 1100px, 34px from 640px and fluid on a phone. Given cells
 * are focusable and their label says "dada" (buttons cannot be aria-readonly), so the focus never drops out of
 * the board when the selection crosses one.
 */
export function SudokuGrid({ grid, selectedCell, onCellClick, onKeyAction }: SudokuGridProps) {
  const t = useTranslations("arcade")
  const tPokedex = useTranslations("pokedex")
  const typeName = (type: string) => tPokedex(`type_${type.toLowerCase()}`)
  const boardRef = useRef<HTMLDivElement>(null)

  // When a key moves the selection, the focus follows it. A click or a Tab
  // already put the focus on the selected cell, so this does nothing then.
  useEffect(() => {
    const board = boardRef.current
    if (!selectedCell || !board?.contains(document.activeElement)) return
    board
      .querySelector<HTMLElement>(`[data-row="${selectedCell[0]}"][data-col="${selectedCell[1]}"]`)
      ?.focus()
  }, [selectedCell])

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const action = boardKeyAction(e)
    if (!action) return
    e.preventDefault()
    onKeyAction(action)
  }

  function cellLabel(row: number, col: number, cell: Cell | undefined, selected: boolean) {
    const parts = [
      t("typedoku.cell.position", { row: row + 1, col: col + 1 }),
      cell?.value ? typeName(cell.value) : t("typedoku.cell.empty"),
    ]
    if (cell?.isGiven) parts.push(t("typedoku.cell.given"))
    if (!cell?.value && cell?.notes.length) {
      parts.push(t("typedoku.cell.notes", { list: cell.notes.map(typeName).join(", ") }))
    }
    if (selected) parts.push(t("typedoku.cell.selected"))
    return parts.join(", ")
  }

  const [stopRow, stopCol] = selectedCell ?? [0, 0]

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={t("typedoku.boardLabel")}
      onKeyDown={handleKeyDown}
      className="grid w-full grid-cols-3 gap-1.5 sm:w-fit"
    >
      {[0, 1, 2].map((boxRow) => (
        <Fragment key={boxRow}>
          {[0, 1, 2].map((boxCol) => (
            <div
              key={`${boxRow}-${boxCol}`}
              className="grid grid-cols-3 gap-1 rounded-[10px] border border-white/[.07] bg-black/30 p-1"
            >
              {[0, 1, 2].map((cellRow) => (
                <Fragment key={cellRow}>
                  {[0, 1, 2].map((cellCol) => {
                    const row = boxRow * 3 + cellRow
                    const col = boxCol * 3 + cellCol
                    const cell = grid[row]?.[col]
                    const selected = selectedCell?.[0] === row && selectedCell?.[1] === col

                    return (
                      <button
                        key={`${row}-${col}`}
                        type="button"
                        onClick={() => onCellClick(row, col)}
                        onFocus={() => onCellClick(row, col)}
                        tabIndex={row === stopRow && col === stopCol ? 0 : -1}
                        data-row={row}
                        data-col={col}
                        aria-current={selected ? "true" : undefined}
                        data-given={cell?.isGiven ? "" : undefined}
                        aria-label={cellLabel(row, col, cell, selected)}
                        className={cn(
                          "flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border",
                          "sm:h-[2.125rem] sm:w-[2.125rem] min-[1100px]:h-10 min-[1100px]:w-10",
                          "font-ar-mono text-[0.6875rem] font-bold uppercase leading-none transition-colors",
                          cell?.value
                            ? TYPE_SKIN[cell.value]
                            : "border-white/[.08] bg-ar-void-2/60 text-ar-ink-muted",
                          cell?.isGiven ? "cursor-default" : "hover:border-ar-cyan/60",
                          selected && "ring-2 ring-ar-magenta",
                          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ar-cyan",
                        )}
                      >
                        {cell?.value ? (
                          <span className="flex flex-col items-center gap-px">
                            <span className="text-[0.8125rem]">{typeNumber(cell.value)}</span>
                            <span className="text-[0.6875rem] font-semibold normal-case tracking-tight">
                              {typeName(cell.value).slice(0, 3)}
                            </span>
                          </span>
                        ) : (
                          <span aria-hidden className="grid h-full w-full grid-cols-3 gap-px p-px">
                            {TYPES.map((type) => (
                              <span
                                key={type}
                                className={cn(
                                  "flex items-center justify-center rounded-[1px] text-[0.6875rem] font-bold leading-none",
                                  cell?.notes.includes(type) ? TYPE_SKIN[type] : "text-transparent",
                                )}
                              >
                                {cell?.notes.includes(type) ? typeNumber(type) : ""}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </Fragment>
              ))}
            </div>
          ))}
        </Fragment>
      ))}
    </div>
  )
}
