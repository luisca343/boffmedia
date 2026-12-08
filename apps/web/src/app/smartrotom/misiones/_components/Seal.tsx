"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { SealState } from "../_types"
import { SEAL_INK, SEAL_LABEL_KEY, SEAL_WAX } from "../_utils/status"

const GLYPH_INK = "#2A1A0A"
const CREAM = "#FBF0CF"

/** The mark struck into each wax, in the 40-unit box of the design's Sello. */
const GLYPHS: Record<SealState, ReactNode> = {
  available: (
    <>
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="#5E1608" strokeWidth="1" opacity=".6" />
      <path d="M20 11v11.5" stroke={CREAM} strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="20" cy="28" r="2.1" fill={CREAM} />
    </>
  ),
  active: (
    <>
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="#6B440F" strokeWidth="1" opacity=".55" />
      <path
        d="M15.5 29V11.5M15.5 12.5h10.5l-3 4 3 4H15.5"
        fill="none"
        stroke={GLYPH_INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  ),
  ready: (
    <>
      <circle cx="20" cy="20" r="13.5" fill={GLYPH_INK} />
      <path
        d="M13.5 20.5l4.5 4.5 8.5-9.5"
        fill="none"
        stroke="#F5D785"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  locked: (
    <>
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="#4A4338" strokeWidth="1" opacity=".6" />
      <path
        d="M14 19h12v9H14zM16.5 19v-3.5a3.5 3.5 0 017 0V19"
        fill="none"
        stroke={GLYPH_INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="23.5" r="1.4" fill={GLYPH_INK} />
    </>
  ),
  completed: (
    <>
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="#14253F" strokeWidth="1" opacity=".7" />
      <path
        d="M13 20.5l5 5 9.5-10.5"
        fill="none"
        stroke={CREAM}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  failed: (
    <>
      <path d="M3 17l9 2 5-4 6 6 6-3 8 3" fill="none" stroke="#6B3F1C" strokeWidth="1.6" />
      <path d="M14 14l12 12M26 14L14 26" stroke={CREAM} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
}

interface SealProps {
  state: SealState
  /** Box size in px. */
  size?: number
  /** Show the state's name beside the wax, in its own ink. Otherwise the seal is an image named by it. */
  label?: boolean
  className?: string
}

/**
 * The wax seal every paper wears. The five visible states differ in lightness
 * as well as hue (D17), so none of them rests on colour alone; with `label` the
 * word sits beside it, otherwise the SVG carries the name.
 */
export function Seal({ state, size = 28, label = false, className }: SealProps) {
  const t = useTranslations("misiones")
  const name = t(SEAL_LABEL_KEY[state])
  const wax = SEAL_WAX[state]

  const svg = (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className="flex-none"
      role={label ? undefined : "img"}
      aria-label={label ? undefined : name}
      aria-hidden={label ? true : undefined}
      focusable="false"
      style={{ filter: "drop-shadow(0 1px 1px rgba(20,10,0,.45))" }}
    >
      <circle
        cx="20"
        cy="20"
        r="17"
        fill={wax}
        stroke={wax}
        strokeWidth="3.4"
        strokeDasharray="6.4 2.5"
        strokeLinecap="round"
      />
      {GLYPHS[state]}
    </svg>
  )

  if (!label) return <span className={cn("inline-flex flex-none", className)}>{svg}</span>

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      {svg}
      <span className="ms-lab" style={{ color: SEAL_INK[state] }}>
        {name}
      </span>
    </span>
  )
}
