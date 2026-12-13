"use client"

import { useEffect, type ReactNode } from "react"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { AppQueryProvider as PasaporteQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { useReducedMotion } from "./_stores/usePassportStore"

/**
 * The Pasaporte's scope root: every `ps-*` token is a CSS var
 * declared on `.ps-app`, so nothing resolves without it — and anything portaled out of it
 * (the replay sheet, the menu) re-applies it through `ThemedLayer`.
 *
 * FIXED CANVAS. The app deliberately never calls `useRotomMode()`: the desk is always dark
 * and the paper always cream, in every platform theme. A passport is a physical object and
 * its pages do not turn dark because the OS did — the same stance as Furret Today's
 * newsprint and Gobierno's warm paper.
 *
 * `data-motion` is a DOCUMENT property, not a theme: whether anything animates at all
 * (stored choice, else the operating system's setting).
 *
 * One flex column. The book is the only child and fills it; the container keeps the
 * height contract of every SmartRotom page (`100dvh` minus the RotomNav) and stays
 * `overflow-hidden` — when the window is too small the BOOK's stage scrolls, not this
 * container (RF-22).
 */
export default function PasaporteLayout({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion()

  const manifest = useSpriteManifestStore((s) => s.manifest)
  const fetchManifest = useSpriteManifestStore((s) => s.fetchManifest)
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const fetchAllPokemon = usePokemonStore((s) => s.fetchAllPokemon)

  // Both stores back the paper: the manifest resolves every sprite, and the species list is
  // where a Pokémon's TYPES come from — the game server's party payload has none.
  useEffect(() => {
    if (!manifest) void fetchManifest()
  }, [manifest, fetchManifest])

  useEffect(() => {
    if (allPokemon.length === 0) void fetchAllPokemon()
  }, [allPokemon.length, fetchAllPokemon])

  return (
    <div
      className="ps-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden font-ps"
      data-motion={reduced ? "off" : "on"}
    >
      <PasaporteQueryProvider>{children}</PasaporteQueryProvider>
    </div>
  )
}
