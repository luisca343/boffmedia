"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { fitBoard, type BoardFit } from "../_utils/boardFit"

type Size = { w: number; h: number }

/**
 * Fits the Inicio board to the element it is attached to. The element must get its size from its
 * parent (flex 1 1 0, min-height 0), never from its tiles, so measuring cannot loop. `fit` is null
 * until the first measure; the board draws static skeletons until then.
 */
export function useBoardFit(sizes: readonly number[], flat: boolean): { ref: (node: HTMLElement | null) => void; fit: BoardFit | null; size: Size | null } {
  const [size, setSize] = useState<Size | null>(null)
  const node = useRef<HTMLElement | null>(null)
  const observer = useRef<ResizeObserver | null>(null)

  const measure = useCallback(() => {
    const el = node.current
    if (!el) return
    const w = el.clientWidth
    const h = el.clientHeight
    setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }))
  }, [])

  const ref = useCallback(
    (el: HTMLElement | null) => {
      observer.current?.disconnect()
      observer.current = null
      node.current = el
      if (!el) return
      measure()
      observer.current = new ResizeObserver(measure)
      observer.current.observe(el)
    },
    [measure],
  )

  useEffect(() => () => observer.current?.disconnect(), [])

  const key = sizes.join(",")
  const fit = useMemo(() => (size && size.w > 0 && size.h > 0 ? fitBoard(sizes, size.w, size.h, { flat }) : null), [key, size, flat])

  return { ref, fit, size }
}
