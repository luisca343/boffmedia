"use client"

import { useFormatter, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { Cell } from "../types"
import BombBurst from "./VoltorbIcon"

interface CellProps {
  cell: Cell
  rowIndex: number
  colIndex: number
  /** A bomb ended the round: this is the card that did it. */
  hit?: boolean
  /** The round is over: cards no longer answer. */
  over: boolean
  /** Memo is on: a press writes a note instead of flipping. */
  memo: boolean
  onClick: () => void
  /** Roving tabindex: 0 on the board's one Tab stop, -1 on the rest (arrows move between cards). */
  tabIndex?: number
}

// The face of a card that is up, by value. Full literal classes: `bg-${…}` never compiles.
const FACE: Record<number, string> = {
  1: "border-[#c9b48a] bg-[#f6e7c8] text-[#75624d] shadow-[0_2px_0_#0c0504]",
  2: "border-[#c9ffd9] bg-[linear-gradient(#e3f9ea,#86dc9b)] text-[#2a1403] shadow-[0_2px_0_#0c0504]",
  3: "border-[#fff3c4] bg-[linear-gradient(#fff3c8,#ffc24a)] text-[#2a1403] shadow-[0_2px_0_#0c0504,0_0_calc(16px_*_var(--ar-glow))_rgb(255_194_74/.7)]",
}

const BOMB_FACE = "border-[#7a110b] bg-[#1f0e08] text-[#e23a2e] shadow-[0_2px_0_#0c0504]"

/** Where each note sits on a face-down card: the bomb top left, then 1, 2, 3. */
const NOTES = [0, 1, 2, 3] as const

/**
 * One card of the board. Face down it is red lacquer with the notes the player wrote on
 * it; face up it shows its multiplier, or the bomb. The spoken name always says what the
 * card is: «Fila 2, columna 4: carta 3», «…boca abajo, apuntado bomba y 1».
 */
export default function CellComponent({ cell, rowIndex, colIndex, hit, over, memo, onClick, tabIndex }: CellProps) {
  const t = useTranslations("arcade")
  const format = useFormatter()
  const row = rowIndex + 1
  const col = colIndex + 1

  let label: string
  if (cell.revealed) {
    label =
      cell.value === 0
        ? t("voltorb.cellBomb", { row, col })
        : t("voltorb.cellCard", { row, col, value: cell.value })
  } else if (cell.marks.length > 0) {
    const marks = format.list(cell.marks.map((m) => (m === 0 ? t("voltorb.markBomb") : String(m))))
    label = t("voltorb.cellDownMarked", { row, col, marks })
  } else {
    label = t("voltorb.cellDown", { row, col })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={tabIndex}
      aria-label={label}
      data-row={rowIndex}
      data-col={colIndex}
      className={cn(
        "relative grid aspect-square min-w-0 select-none place-items-center rounded-lg border-2 p-0",
        "font-ar-display text-[30px] leading-none arq-699:text-[24px] arw-1800:text-[26px]",
        cell.revealed
          ? cn(cell.value === 0 ? BOMB_FACE : FACE[cell.value], hit && "border-[#ff7a66] shadow-[0_0_0_3px_#e23a2e]")
          : cn(
              "border-[#f1d9a8] bg-[repeating-linear-gradient(45deg,#cf261b_0_7px,#8a160f_7px_14px)] text-white shadow-[0_3px_0_#0c0504]",
              !over && "hover:brightness-110",
              memo && !over && "cursor-cell border-dashed border-[#ffc24a]",
            ),
        over && "cursor-default",
      )}
    >
      {cell.revealed ? (
        cell.value === 0 ? (
          <BombBurst className="h-[58%] w-[58%]" />
        ) : (
          <b aria-hidden className="font-normal">
            {cell.value}
          </b>
        )
      ) : (
        cell.marks.length > 0 && (
          <span aria-hidden className="pointer-events-none absolute inset-[3px] grid grid-cols-2 grid-rows-2">
            {NOTES.map((note) => (
              <i
                key={note}
                className={cn(
                  "grid place-items-center font-ar-mono text-[15px] font-bold not-italic leading-none text-white [text-shadow:0_1px_0_#0c0504]",
                  !cell.marks.includes(note) && "invisible",
                )}
              >
                {note === 0 ? <BombBurst className="h-[15px] w-[15px] text-[#ffe066]" /> : note}
              </i>
            ))}
          </span>
        )
      )}
    </button>
  )
}
