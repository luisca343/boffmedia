"use client"

import { createContext, useContext, useMemo, useState, type ReactNode } from "react"

export interface PaletteInfo {
  name: string
  /** Pixelmon sprite resource for this gender + palette, as the API names it. */
  sprite?: string
}

export interface GenderPalettes {
  gender: string
  palettes: PaletteInfo[]
}

export interface EntryVariant {
  gender: string
  palette: string
  /**
   * The selected palette's exact sprite resource. Palette names are not unique within a gender
   * (the API can list one name twice with different sprites), and the same name differs per
   * gender, so the sprite — not the name — identifies what the hero shows.
   */
  sprite?: string
}

interface EntryVariantValue extends EntryVariant {
  palettes: GenderPalettes[]
  select: (next: Partial<EntryVariant>) => void
}

const EntryVariantContext = createContext<EntryVariantValue | null>(null)

function initialVariant(palettes: GenderPalettes[]): EntryVariant {
  const first = palettes[0]
  const start = first?.palettes.find((palette) => palette.name === "none") ?? first?.palettes[0]
  return { gender: first?.gender ?? "ALL", palette: start?.name ?? "none", sprite: start?.sprite }
}

/**
 * Holds the gender/palette selected in the showcase; the stage sprite and the 3D model both
 * follow it. `resetKey` (dex:form) clears it when the entry or its form changes, without
 * remounting the children: the showcase and its 3D viewer stay put.
 */
export function EntryVariantProvider({ palettes, resetKey, children }: { palettes: GenderPalettes[]; resetKey: string; children: ReactNode }) {
  const [variant, setVariant] = useState<EntryVariant>(() => initialVariant(palettes))
  const [seenKey, setSeenKey] = useState(resetKey)
  if (seenKey !== resetKey) {
    setSeenKey(resetKey)
    setVariant(initialVariant(palettes))
  }
  const value = useMemo<EntryVariantValue>(
    () => ({ ...variant, palettes, select: (next) => setVariant((prev) => ({ ...prev, ...next })) }),
    [variant, palettes],
  )
  return <EntryVariantContext.Provider value={value}>{children}</EntryVariantContext.Provider>
}

export function useEntryVariant(): EntryVariantValue {
  const value = useContext(EntryVariantContext)
  if (!value) throw new Error("useEntryVariant must be used inside EntryVariantProvider")
  return value
}
