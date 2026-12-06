import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { TYPES, TYPE_SKIN, type Cell } from "../_utils/sudoku"

export interface SudokuGridProps {
  grid: Cell[][]
  selectedCell: [number, number] | null
  onCellClick: (row: number, col: number) => void
}

/** The 9×9 board, drawn as nine 3×3 boxes so the box borders read without extra rules. */
export function SudokuGrid({ grid, selectedCell, onCellClick }: SudokuGridProps) {
  const t = useTranslations("arcade")

  function cellLabel(row: number, col: number, cell: Cell | undefined, selected: boolean) {
    const parts = [
      t("typedoku.cell.position", { row: row + 1, col: col + 1 }),
      cell?.value ? cell.value : t("typedoku.cell.empty"),
    ]
    if (cell?.isGiven) parts.push(t("typedoku.cell.given"))
    if (!cell?.value && cell?.notes.length) {
      parts.push(t("typedoku.cell.notes", { list: cell.notes.join(", ") }))
    }
    if (selected) parts.push(t("typedoku.cell.selected"))
    return parts.join(", ")
  }

  return (
    <div role="group" aria-label={t("typedoku.boardLabel")} className="mx-auto grid max-w-[35rem] grid-cols-3 gap-1.5">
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
                        disabled={cell?.isGiven}
                        data-sudoku-cell=""
                        aria-current={selected ? "true" : undefined}
                        aria-label={cellLabel(row, col, cell, selected)}
                        className={cn(
                          "flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border",
                          "font-ar-mono text-[0.6875rem] font-bold uppercase leading-none transition-colors",
                          cell?.value
                            ? TYPE_SKIN[cell.value]
                            : "border-white/[.08] bg-ar-void-2/60 text-ar-ink-muted",
                          cell?.isGiven ? "cursor-not-allowed" : "hover:border-ar-cyan/60",
                          selected && "ring-2 ring-ar-magenta",
                        )}
                      >
                        {cell?.value ? (
                          <span className="truncate px-0.5">{cell.value}</span>
                        ) : (
                          <span className="grid h-full w-full grid-cols-3 gap-px p-px">
                            {TYPES.map((type) => (
                              <span
                                key={type}
                                className={cn(
                                  "flex items-center justify-center rounded-[1px] text-[0.6875rem] font-bold leading-none",
                                  cell?.notes.includes(type)
                                    ? TYPE_SKIN[type]
                                    : "text-transparent",
                                )}
                              >
                                {cell?.notes.includes(type) ? type[0] : ""}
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
