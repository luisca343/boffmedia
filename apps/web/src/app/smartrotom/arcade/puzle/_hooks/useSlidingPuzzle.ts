"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRetoStore } from "../../_hooks/useRetoStore"
import { hashSeed, mulberry32 } from "../../_utils/seed"
import { EMPTY, HEIGHT, SIZE, WIDTH, isSolved, shuffleBoard, slide, type Board } from "../_utils/board"

export interface PuzzlePiece {
  id: number
  src: string
  position: number
}

export const SOURCE_IMAGE =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/steam-Ll038vGbTpPrpTm9AiPMgZqMvg3FHF.png"

/**
 * The 3×3 sliding puzzle. The source image is sliced on a canvas into eight tiles plus the
 * hole; the layout comes from `_utils/board`. The first layout of a visit is the day's
 * (seeded by the Arcade day, solvable, the same for everyone until 06:00); «Barajar» deals
 * a random Práctica layout, and so does a visit without a session. Every slide counts a
 * move. Only the daily layout records anything: solving it writes the reto and, if it took
 * fewer moves than the mark, the mark.
 *
 * Every shuffle restarts from the full nine-tile cut: the hole is a tile too.
 */
export function useSlidingPuzzle() {
  const store = useRetoStore()
  const { uuid, day, ready, setReto, setMark } = store
  const [tiles, setTiles] = useState<string[]>([])
  const [board, setBoard] = useState<Board | null>(null)
  const [practice, setPractice] = useState(false)
  const [moves, setMoves] = useState(0)

  useEffect(() => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      const pieceWidth = Math.floor(img.width / WIDTH)
      const pieceHeight = Math.floor(img.height / HEIGHT)
      const canvas = document.createElement("canvas")
      canvas.width = pieceWidth
      canvas.height = pieceHeight
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const cut: string[] = []
      for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
          ctx.clearRect(0, 0, pieceWidth, pieceHeight)
          ctx.drawImage(img, x * pieceWidth, y * pieceHeight, pieceWidth, pieceHeight, 0, 0, pieceWidth, pieceHeight)
          cut.push(canvas.toDataURL())
        }
      }
      setTiles(cut)
    }
    img.src = SOURCE_IMAGE
  }, [])

  const imageLoaded = tiles.length === SIZE

  // The first layout waits for the picture and for the browser to say which Arcade day it is.
  // With a session it is the day's layout; without one nothing can be saved: Práctica.
  useEffect(() => {
    if (board || !imageLoaded || !ready || !day) return
    if (uuid) {
      setBoard(shuffleBoard(mulberry32(hashSeed(`${day}:puzle`))))
      setPractice(false)
    } else {
      setBoard(shuffleBoard())
      setPractice(true)
    }
    setMoves(0)
  }, [board, imageLoaded, ready, day, uuid])

  const isComplete = board !== null && isSolved(board)

  const pieces = useMemo<PuzzlePiece[]>(() => {
    if (!board || !imageLoaded) return []
    const placed: PuzzlePiece[] = []
    board.forEach((id, position) => {
      if (id !== EMPTY) placed.push({ id, src: tiles[id], position })
    })
    return placed
  }, [board, imageLoaded, tiles])

  const movePiece = useCallback(
    (clicked: PuzzlePiece) => {
      if (!board || isComplete) return
      const next = slide(board, clicked.position)
      if (!next) return
      const total = moves + 1
      setBoard(next)
      setMoves(total)
      if (isSolved(next) && !practice) {
        setReto("puzle", "resuelto")
        setMark({ game: "puzle", moves: total })
      }
    },
    [board, isComplete, moves, practice, setReto, setMark],
  )

  /** «Barajar»: a random layout that counts for nothing. */
  const shuffle = useCallback(() => {
    if (!imageLoaded) return
    setBoard(shuffleBoard())
    setPractice(true)
    setMoves(0)
  }, [imageLoaded])

  return {
    /** The player's uuid: `null` signed out, where every layout is Práctica and nothing is stored. */
    uuid,
    /** The Arcade day key, `null` until the browser has answered. */
    day,
    columns: WIDTH,
    /** `true` once the picture is cut and the first layout is dealt. */
    imageLoaded: imageLoaded && board !== null,
    isComplete,
    /** A Práctica layout: it changes neither the mark nor the reto. */
    practice,
    movePiece,
    moves,
    pieces,
    shuffle,
    /** The best (fewest) moves in this browser. */
    markMoves: store.mark("puzle")?.moves ?? null,
    /** Today's reto as the store has it (a solved reto stays solved on a replay). */
    reto: store.reto("puzle"),
  }
}
