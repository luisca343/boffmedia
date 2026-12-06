"use client"

import { useLayoutEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Corners } from "../../_components/ui"
import type { PuzzlePiece } from "../_hooks/useSlidingPuzzle"

export interface PuzzleBoardProps {
  pieces: PuzzlePiece[]
  columns: number
  isComplete: boolean
  onMove: (piece: PuzzlePiece) => void
}

const CELL = 100
const TILE = 98

const offset = (position: number, columns: number) =>
  `translate(${(position % columns) * CELL}px, ${Math.floor(position / columns) * CELL}px)`

/** The tray. Pieces are absolutely placed and slide on a CSS transform — no motion lib. */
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
    for (const piece of pieces) {
      const from = lastPosition.current.get(piece.id)
      lastPosition.current.set(piece.id, piece.position)
      const node = nodes.current.get(piece.id)
      if (reduce || from === undefined || from === piece.position || !node) continue
      node.animate([{ transform: offset(from, columns) }, { transform: offset(piece.position, columns) }], {
        duration: 300,
        easing: "ease-out",
      })
    }
  }, [pieces, columns])

  return (
    <div
      className={cn(
        "ar-scanlines relative mx-auto rounded-[14px] border bg-black/50 p-1",
        isComplete ? "border-ar-lime/60 shadow-[0_0_36px_-6px_rgb(var(--ar-lime)/.5)]" : "border-white/10",
      )}
      style={{ width: columns * CELL + 8, height: columns * CELL + 8 }}
    >
      <Corners tone={isComplete ? "lime" : "violet"} inset={4} size={12} />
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
            "absolute left-1 top-1 overflow-hidden rounded-[6px] border border-white/[.08]",
            "hover:brightness-125 focus-visible:brightness-125",
          )}
          style={{
            width: TILE,
            height: TILE,
            transform: offset(piece.position, columns),
          }}
        >
          {/* A tile is a canvas data URL — there is nothing for next/image to fetch or optimise. */}
          <img src={piece.src} alt="" className="h-full w-full object-cover" />
        </button>
      ))}
    </div>
  )
}
