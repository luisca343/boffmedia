"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { useTranslations } from "next-intl"
import { ChevronLeftIcon, ChevronRightIcon } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { PokedexStatus } from "../../../dexUtils"
import { speciesLabel } from "../../../_utils/entryNames"

export type PagerTarget = { dex: number; name: string; spriteUrl?: string } | null

const entryHref = (dex: number) => `/smartrotom/pokedex/entrada/${dex}`

// Arrow keys belong to whatever widget has focus: fields, sliders, menus, grids…
function ownsArrowKeys(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true
  return target.closest('[role="slider"],[role="listbox"],[role="menu"],[role="menubar"],[role="radiogroup"],[role="tablist"],[role="grid"],[role="combobox"]') !== null
}

/** Previous / next species cards, plus ← / → shortcuts. Compact mode collapses them to sprites (CSS). */
export function EntryPager({ prev, next }: { prev: PagerTarget; next: PagerTarget }) {
  const router = useRouter()
  const prevHref = prev ? entryHref(prev.dex) : null
  const nextHref = next ? entryHref(next.dex) : null

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
      if (ownsArrowKeys(event.target)) return
      const href = event.key === "ArrowLeft" ? prevHref : nextHref
      if (!href) return
      event.preventDefault()
      router.push(href)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [prevHref, nextHref, router])

  if (!prev && !next) return null

  return (
    <div className="flex items-center gap-1.5">
      {prev && <PagerCard dir="prev" target={prev} />}
      {next && <PagerCard dir="next" target={next} />}
    </div>
  )
}

function PagerCard({ dir, target }: { dir: "prev" | "next"; target: NonNullable<PagerTarget> }) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  // Neighbours are species, so their status is the base form's — the same key the dex list uses.
  const unseen = getPokemonStatus(target.dex, "base") === PokedexStatus.UNSEEN
  const name = unseen ? "???" : speciesLabel(t, target.name)
  const label = t(dir === "prev" ? "hero.navPrevious" : "hero.navNext", { dex: target.dex, name })
  const Chevron = dir === "prev" ? ChevronLeftIcon : ChevronRightIcon

  const sprite = (
    <span className="dex-pager-sprite">
      <PokemonSprite
        id={target.dex}
        form="base"
        palette="none"
        width={40}
        height={40}
        hide={true}
        inverted={true}
        url={target.spriteUrl || undefined}
        className={unseen ? "opacity-50" : ""}
      />
    </span>
  )
  const text = (
    <span className={`dex-pager-text ${dir === "next" ? "items-end text-right" : ""}`}>
      <span className="font-pk-mono text-xs text-pk-surface-400">#{String(target.dex).padStart(4, "0")}</span>
      <span className="truncate text-[0.8125rem] font-bold">{name}</span>
    </span>
  )

  return (
    <Link
      href={entryHref(target.dex)}
      prefetch={true}
      title={`${label} (${dir === "prev" ? "←" : "→"})`}
      aria-label={label}
      aria-keyshortcuts={dir === "prev" ? "ArrowLeft" : "ArrowRight"}
      data-dir={dir}
      className="dex-pager-card dex-focus"
    >
      {dir === "prev" && <Chevron className="h-3.5 w-3.5 shrink-0 text-pk-surface-400" />}
      {dir === "prev" ? sprite : text}
      {dir === "prev" ? text : sprite}
      {dir === "next" && <Chevron className="h-3.5 w-3.5 shrink-0 text-pk-surface-400" />}
    </Link>
  )
}
