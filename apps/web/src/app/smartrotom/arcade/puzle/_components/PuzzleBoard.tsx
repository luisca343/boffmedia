"use client"

import { useLayoutEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { PuzzlePiece } from "../_hooks/useSlidingPuzzle"

export interface PuzzleBoardProps {
  pieces: PuzzlePiece[]
  columns: number
  isComplete: boolean
  onMove: (piece: PuzzlePiece) => void
}

/** A square moves by whole multiples of its own size, so the board scales to any width. */
const offset = (position: number, columns: number) =>
  `translate(${(position % columns) * 100}%, ${Math.floor(position / columns) * 100}%)`

/**
 * The tray. Pieces are absolutely placed in thirds of the board and slide on a transform, so
 * a tile is a third of whatever width the screen gives the board (never under 44px on a
 * phone). No motion lib.
 */
export function PuzzleBoard({ pieces, columns, isComplete, onMove }: PuzzleBoardProps) {
  const t = useTranslations("arcade")
  const nodes = useRef(new Map<number, HTMLButtonElement>())
  const lastPosition = useRef(new Map<number, number>())
  // DOM (and so Tab) order follows the board, row by row, not the piece id.
  const ordered = [...pieces].sort((a, b) => a.position - b.position)
  const taken = new Set(pieces.map((p) => p.position))
  let hole = -1
  for (let i = 0; i < columns * columns; i++) {
    if (!taken.has(i)) hole = i
  }
  const movable = (position: number) =>
    hole >= 0 &&
    Math.abs(Math.floor(position / columns) - Math.floor(hole / columns)) +
      Math.abs((position % columns) - (hole % columns)) ===
      1

  // The slide is played with the Web Animations API, not a CSS transition: sorting by position
  // makes React re-insert a piece that moves down a row, and a re-inserted node drops its
  // CSS transition, so that piece would jump instead of sliding.
  useLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const off = document.querySelector('.ar-app[data-motion="off"]') !== null
    for (const piece of pieces) {
      const from = lastPosition.current.get(piece.id)
      lastPosition.current.set(piece.id, piece.position)
      const node = nodes.current.get(piece.id)
      if (reduce || off || from === undefined || from === piece.position || !node) continue
      node.animate([{ transform: offset(from, columns) }, { transform: offset(piece.position, columns) }], {
        duration: 300,
        easing: "ease-out",
      })
    }
  }, [pieces, columns])

  return (
    <div
      role="group"
      aria-label={t("puzle.boardLabel")}
      className={cn(
        "relative mx-auto aspect-square w-full max-w-[420px] rounded-[10px] bg-[#f1d9a8] p-1.5 arw-1800:max-w-[360px]",
        isComplete && "shadow-[0_0_calc(28px*var(--ar-glow))_rgb(134_220_155/.6)]",
      )}
    >
      <div className="relative h-full w-full overflow-hidden rounded-md bg-[#170c09]">
        {ordered.map((piece) => (
          <button
            key={piece.id}
            ref={(node) => {
              if (node) nodes.current.set(piece.id, node)
              else nodes.current.delete(piece.id)
            }}
            type="button"
            onClick={() => onMove(piece)}
            aria-label={t(movable(piece.position) ? "puzle.pieceAriaMovable" : "puzle.pieceAriaAt", {
              number: piece.id + 1,
              row: Math.floor(piece.position / columns) + 1,
              col: (piece.position % columns) + 1,
            })}
            className={cn(
              "absolute left-0 top-0 block p-[3px]",
              "focus-visible:z-10 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-ar-ink",
              movable(piece.position) ? "cursor-pointer" : "cursor-default",
            )}
            style={{
              width: `${100 / columns}%`,
              height: `${100 / columns}%`,
              transform: offset(piece.position, columns),
            }}
          >
            <span
              className={cn(
                "relative block h-full w-full overflow-hidden rounded-md",
                movable(piece.position) && !isComplete && "shadow-[inset_0_0_0_3px_rgb(var(--ar-acc))]",
              )}
            >
              {/* A tile is a canvas data URL — there is nothing for next/image to fetch or optimise. */}
              <img src={piece.src} alt="" className="h-full w-full object-cover" />
              <span
                aria-hidden
                className="absolute left-1.5 top-1 font-ar-mono text-[15px] font-bold text-white [text-shadow:0_1px_2px_#000,0_0_6px_#000]"
              >
                {piece.id + 1}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
