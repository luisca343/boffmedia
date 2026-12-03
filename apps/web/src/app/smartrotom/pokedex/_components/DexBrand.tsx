"use client"

import { useTranslations } from "next-intl"

/**
 * The Pokédex lockup, the same in the sidebar and on the landing: a solid ball mark, no container,
 * always in SmartRotom orange (the brand does not follow the page's type accent), then one line
 * in the Pokédex display face. The chrome above already says SmartRotom. `compact` (collapsed
 * sidebar) keeps only the mark.
 */
export function DexBrand({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("pokedex")
  const name = t("home.masthead.title")
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <BallMark />
      {compact ? (
        <span className="sr-only">{name}</span>
      ) : (
        <span className="truncate font-pk-display text-[1.0625rem] font-bold leading-none tracking-tight text-pk-surface-50">{name}</span>
      )}
    </span>
  )
}

/** Filled top half, outlined bottom half, the band and button cut out: reads as a mark at 26px, not a line icon. */
function BallMark() {
  return (
    <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true" className="shrink-0 text-sr-accent-bright">
      <path d="M1.5 10.9a10.5 10.5 0 0 1 21 0h-6.2a4.4 4.4 0 0 0-8.6 0Z" fill="currentColor" />
      <path d="M2.4 13.1a9.6 9.6 0 0 0 19.2 0h-5.3a4.4 4.4 0 0 1-8.6 0Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.3" fill="currentColor" />
    </svg>
  )
}
