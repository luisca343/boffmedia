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
 * Holds the gender/palette selected in the variants section; the hero sprite and the 3D model
 * both follow it. Key it by dex:form so a form change resets it.
 */
export function EntryVariantProvider({ palettes, children }: { palettes: GenderPalettes[]; children: ReactNode }) {
  const [variant, setVariant] = useState<EntryVariant>(() => initialVariant(palettes))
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
