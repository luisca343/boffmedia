import type { CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { PokemonTypeGlyph } from "@boffmedia/ui"
import { TYPE_LABEL_KEYS } from "../../_utils/typeColors"
import { TYPE_BADGE_TOKENS } from "../../_utils/typeBadge"

// The Pokédex type badge. Split construction: a solid type-colour block carries the
// glyph, a deep type-tinted body carries the localized label. Colour, glyph and label
// each identify the type on their own, so a badge still reads in greyscale, for
// colour-blind players, and at `sm` where the label is short.
// Move-damage categories (physical/special/status) reuse the same badge.
// Client component on purpose: most call sites are already client, and a server
// call site can render it across the boundary without an async signature.

// Message keys for the move-damage categories (types come from TYPE_LABEL_KEYS).
const CATEGORY_LABEL_KEYS: Record<string, string> = {
  physical: "type_physical",
  special: "type_special",
  status: "type_status",
}

export type TypeChipSize = "sm" | "md" | "lg"

const SIZES: Record<TypeChipSize, { h: number; glyph: number; fs: number; padX: number; radius: number }> = {
  sm: { h: 20, glyph: 12, fs: 12, padX: 7, radius: 4 },
  md: { h: 24, glyph: 14, fs: 12, padX: 9, radius: 5 },
  lg: { h: 30, glyph: 17, fs: 14, padX: 11, radius: 6 },
}

/** Where a badge sits inside a joined pair; it squares off the shared edge. */
type Join = "none" | "start" | "end"

function radii(r: number, join: Join): string {
  if (join === "start") return `${r}px 0 0 ${r}px`
  if (join === "end") return `0 ${r}px ${r}px 0`
  return `${r}px`
}

export function TypeGlyph({ type, size = 12 }: { type: string; size?: number }) {
  return <PokemonTypeGlyph type={type.toLowerCase()} size={size} />
}

export function useTypeLabel() {
  const t = useTranslations("pokedex")
  return (type: string) => {
    const key = type.toLowerCase()
    const labelKey = TYPE_LABEL_KEYS[key] ?? CATEGORY_LABEL_KEYS[key]
    return labelKey ? t(labelKey) : type
  }
}

export function TypeChip({
  type,
  size = "md",
  showGlyph = true,
  showLabel = true,
  join = "none",
}: {
  type: string
  size?: TypeChipSize
  showGlyph?: boolean
  showLabel?: boolean
  join?: Join
}) {
  const labelFor = useTypeLabel()
  const key = type.toLowerCase()
  const tk = TYPE_BADGE_TOKENS[key]
  if (!tk) return null
  const s = SIZES[size]
  const label = labelFor(key)
  const glyphOnly = !showLabel

  const root: CSSProperties = {
    height: s.h,
    borderRadius: radii(s.radius, join),
    boxShadow: `inset 0 0 0 1px ${tk.rim}`,
    background: tk.body,
  }

  return (
    <span
      className="inline-flex flex-none items-stretch overflow-hidden whitespace-nowrap align-middle font-pk leading-none"
      style={root}
      data-type={key}
      {...(glyphOnly ? { role: "img", "aria-label": label, title: label } : {})}
    >
      {showGlyph && (
        <span
          aria-hidden="true"
          className="grid flex-none place-items-center"
          style={{ width: s.h, background: tk.solid, color: tk.glyph }}
        >
          <TypeGlyph type={key} size={s.glyph} />
        </span>
      )}
      {showLabel && (
        <span
          className="flex items-center font-semibold"
          style={{ padding: `0 ${s.padX}px`, color: tk.label, fontSize: s.fs, letterSpacing: ".01em" }}
        >
          {label}
        </span>
      )}
    </span>
  )
}

/**
 * One or two types as a unit. A dual type renders as a single joined badge with a
 * hairline between halves, so "Fire / Flying" reads as one identity, not two tags.
 */
export function TypeChips({
  types,
  size = "md",
  showLabel = true,
  className,
}: {
  types: readonly (string | null | undefined)[]
  size?: TypeChipSize
  showLabel?: boolean
  className?: string
}) {
  const list = types.filter((t): t is string => !!t && !!TYPE_BADGE_TOKENS[t.toLowerCase()])
  if (list.length === 0) return null
  if (list.length === 1)
    return (
      <span className={className}>
        <TypeChip type={list[0]} size={size} showLabel={showLabel} />
      </span>
    )
  return (
    <span className={`inline-flex items-stretch gap-px ${className ?? ""}`}>
      <TypeChip type={list[0]} size={size} showLabel={showLabel} join="start" />
      <TypeChip type={list[1]} size={size} showLabel={showLabel} join="end" />
    </span>
  )
}
