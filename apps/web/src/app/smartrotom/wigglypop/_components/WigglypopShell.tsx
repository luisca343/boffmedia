"use client"

import { Suspense, useEffect, useMemo, type ReactNode } from "react"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useBalance, useOrders, useWpUuid } from "../_hooks/queries"
import { dealFromOrder } from "../_utils/deals"
import { TopNav } from "./TopNav"
import { Banners } from "./shell/Banners"
import { BottomTabs } from "./shell/BottomTabs"
import { LoginPromptHost } from "./modals/LoginPromptModal"

/**
 * The frame every Wigglypop route sits in: top bar, banners, the page, the bottom tabs
 * (narrow widths only, by CSS), and the dialogs host. Kept out of `layout.tsx` because it
 * is a client component that reads the query cache — the layout only mounts the scope root.
 *
 * `Suspense` wraps the parts that read the URL (`useSearchParams`): without it a static
 * route de-opts the whole page to client rendering at build time.
 */
export function WigglypopShell({ children }: { children: ReactNode }) {
  const uuid = useWpUuid()
  const signedIn = uuid !== null

  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const fetchAllPokemon = usePokemonStore((s) => s.fetchAllPokemon)

  // The species list backs the type fallback on listings with no stored type
  // (`typesOf` in queries.ts). Fetched once, here, not by each card in the grid.
  useEffect(() => {
    if (allPokemon.length === 0) void fetchAllPokemon()
  }, [allPokemon.length, fetchAllPokemon])

  const { data: balance } = useBalance()
  const { data: orders } = useOrders()

  // «Tratos» badge: deals whose turn is the viewer's.
  const dealsMine = useMemo(
    () =>
      (orders ?? []).filter((o) => dealFromOrder(o, uuid)?.turn === "me").length,
    [orders, uuid],
  )

  return (
    <>
      <Suspense fallback={null}>
        <TopNav balance={balance ?? null} signedIn={signedIn} dealsMine={dealsMine} />
      </Suspense>
      <Banners signedIn={signedIn} />
      <div className="flex min-h-0 flex-1">{children}</div>
      <BottomTabs signedIn={signedIn} dealsMine={dealsMine} />
      <LoginPromptHost />
    </>
  )
}
