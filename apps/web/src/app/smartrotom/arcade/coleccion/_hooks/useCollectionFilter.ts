"use client"

import { useMemo, useState } from "react"
import type { ObjetoStack } from "../../_utils/inventory"
import type { ItemRarity } from "../../_utils/rarity"

export const ITEMS_PER_PAGE = 20

export type RarityFilter = ItemRarity | "all"
/** Todo · Objetos (everything that is not a Pokémon) · Pokémon. */
export type TypeFilter = "all" | "item" | "pokemon"

/** Lower-case, accents gone: "poke" finds "Pokémon", "pocion" finds "Poción". */
export const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()

/**
 * Search + type + rarity + pagination over the stacks. The search matches the item NAME as
 * the player reads it, not only the raw id, and ignores accents.
 */
export function useCollectionFilter(stacks: ObjetoStack[], nameOf: (stack: ObjetoStack) => string) {
  const [search, setSearch] = useState("")
  const [rarity, setRarity] = useState<RarityFilter>("all")
  const [type, setType] = useState<TypeFilter>("all")
  const [page, setPage] = useState(0)

  const filtered = useMemo(() => {
    const q = fold(search.trim())
    return stacks.filter(
      (stack) =>
        (rarity === "all" || stack.rarity === rarity) &&
        (type === "all" || (type === "pokemon") === (stack.itemType === "pokemon")) &&
        (q === "" || fold(stack.itemId).includes(q) || fold(nameOf(stack)).includes(q)),
    )
  }, [stacks, rarity, type, search, nameOf])

  const pageCount = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE))
  const current = Math.min(page, pageCount - 1)
  const paginated = useMemo(
    () => filtered.slice(current * ITEMS_PER_PAGE, (current + 1) * ITEMS_PER_PAGE),
    [filtered, current],
  )

  return {
    search,
    rarity,
    type,
    page: current,
    pageCount,
    filtered,
    paginated,
    /** Anything narrowing the list: the "Limpiar" button only shows then. */
    active: search.trim() !== "" || rarity !== "all" || type !== "all",
    onSearch: (value: string) => {
      setSearch(value)
      setPage(0)
    },
    onRarity: (value: RarityFilter) => {
      setRarity(value)
      setPage(0)
    },
    onType: (value: TypeFilter) => {
      setType(value)
      setPage(0)
    },
    clear: () => {
      setSearch("")
      setRarity("all")
      setType("all")
      setPage(0)
    },
    onPrevious: () => setPage((p) => Math.max(0, p - 1)),
    onNext: () => setPage((p) => Math.min(pageCount - 1, p + 1)),
  }
}
