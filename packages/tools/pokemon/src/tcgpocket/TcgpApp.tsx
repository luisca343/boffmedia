"use client"

import { useEffect, useState } from "react"

import { useIsToolAccessible } from "@boffmedia/tool-kit"
import { Spinner, ErrorState, ToolSearch, ToolHeader } from "@boffmedia/ui"
import { HeaderTabs } from "../header-tabs"
import { TCGP_NS, useToolT } from "../i18n"
import type { TcgCard } from "./service"
import { useTcgpCards } from "./useTcgpCards"
import { useCollection } from "./useCollection"
import { TcgCardDrawer } from "./tcgp-kit"
import { PanelView } from "./PanelView"
import { CartasView } from "./CartasView"
import { ColeccionView } from "./ColeccionView"
import { SobresView } from "./SobresView"

export type TcgpView = "panel" | "cartas" | "coleccion" | "sobres"

const TABS: { key: TcgpView }[] = [{ key: "panel" }, { key: "cartas" }, { key: "coleccion" }, { key: "sobres" }]

export interface TcgpAppProps {
  /**
   * Which tab to show. Optional, and that is the whole host seam: apps/web has
   * a route per tab and passes the one the URL names, while the launcher has no
   * URLs and lets the component remember. A host that passes `view` must also
   * pass `onViewChange`, or the tabs will appear to do nothing.
   */
  view?: TcgpView
  onViewChange?: (view: TcgpView) => void
  /** sobres/[expansion] deep-link. */
  expansion?: string
  /** cartas/[...params] deep-link — open this card's drawer on load. */
  cardId?: string
  /** Prefilled card search (web's `?q=`). */
  query?: string
  /** Whose collection to show read-only (web's `?u=`). */
  galleryUser?: string | null
  /** Web pushes a route; the launcher swaps its own state. */
  onGalleryUserChange?: (user: string | null) => void
  /** Web pushes `?q=` onto the cards route. */
  onQueryChange?: (query: string) => void
}

export function TcgpApp({
  view: viewProp,
  onViewChange,
  expansion,
  cardId,
  query = "",
  galleryUser: galleryUserProp,
  onGalleryUserChange,
  onQueryChange,
}: TcgpAppProps) {
  const t = useToolT(TCGP_NS)
  // Uncontrolled by default. The launcher never passes `view`, so the tabs work
  // there with no routing at all; on the web the prop always wins.
  const [ownView, setOwnView] = useState<TcgpView>(viewProp ?? "panel")
  const [ownGalleryUser, setOwnGalleryUser] = useState<string | null>(null)
  // One hook per gated tab (fixed count). Panel has no child id: it IS the parent tool.
  const canCards = useIsToolAccessible("pokemon.tcgpocket.cards")
  const canCollection = useIsToolAccessible("pokemon.tcgpocket.collection")
  const canPacks = useIsToolAccessible("pokemon.tcgpocket.packs")
  const can = (key: TcgpView) =>
    key === "cartas" ? canCards : key === "coleccion" ? canCollection : key === "sobres" ? canPacks : true
  const requested = viewProp ?? ownView
  const view: TcgpView = can(requested) ? requested : "panel"
  const galleryUser = view === "coleccion" ? (galleryUserProp ?? ownGalleryUser) : null

  const { data, loading, error, refresh } = useTcgpCards()
  const collection = useCollection({ username: galleryUser || undefined, byId: data?.byId })

  const [drawer, setDrawer] = useState<{ card: TcgCard; list: TcgCard[] } | null>(null)
  const [search, setSearch] = useState("")

  // Close the drawer whenever the view/gallery changes.
  useEffect(() => { setDrawer(null) }, [view, galleryUser])

  // Deep-link: open the requested card once data is available.
  useEffect(() => {
    if (cardId && data?.byId[cardId]) setDrawer({ card: data.byId[cardId], list: data.cards })
  }, [cardId, data])

  const nav = (key: TcgpView) => {
    setOwnView(key)
    onViewChange?.(key)
  }
  const openCard = (card: TcgCard, list: TcgCard[]) => setDrawer({ card, list })
  const goGallery = (user: string) => {
    if (!canCollection) return
    setOwnGalleryUser(user)
    setOwnView("coleccion")
    onGalleryUserChange?.(user)
    onViewChange?.("coleccion")
  }
  const submitSearch = () => {
    const q = search.trim()
    if (!q) return
    setOwnView("cartas")
    onViewChange?.("cartas")
    onQueryChange?.(q)
  }

  const drawerEditable = view === "coleccion" && !galleryUser && collection.editable

  return (
    // Single scroller: the page. A `100vh - nav` box with its own
    // `overflow-y-auto` body nests a second scrollbar inside a document that
    // still scrolls by exactly one Footer's height — scrolling down slides the
    // tool up and leaves the grid peeking through a sliver above the footer.
    <div className="flex min-w-0 flex-col">
      {/* One bar: the tool's name as h1, the three views inline, and the card
          search at the trailing edge. On Cartas the filter row below owns the
          search, so the header one is dropped there (one search, the one that
          filters what is on screen); on the other tabs it jumps to Cartas. */}
      <ToolHeader
        density="bar"
        title={t("app.title")}
        tabs={
          <HeaderTabs
            ariaLabel={t("app.title")}
            value={view}
            onChange={(v) => nav(v as typeof view)}
            tabs={TABS.filter((tab) => can(tab.key)).map((tab) => ({ value: tab.key, label: t(`app.tabs.${tab.key}`) }))}
          />
        }
        actions={
          view === "cartas" ? undefined : (
            <div className="w-[min(18rem,40vw)] max-[720px]:hidden">
              <ToolSearch
                value={search}
                onChange={setSearch}
                onSubmit={submitSearch}
                placeholder={t("app.searchCards")}
                size="sm"
              />
            </div>
          )
        }
      />

      {/* body */}
      <div>
        <div className="mx-auto w-full max-w-[87.5rem] p-[clamp(1.125rem,3vw,2.125rem)]">
          {loading ? (
            <div className="grid min-h-[40vh] place-items-center"><Spinner /></div>
          ) : error || !data ? (
            <div className="grid min-h-[40vh] place-items-center">
              <ErrorState title={t("app.errorTitle")} lead={t("app.errorLead")} onRetry={refresh} />
            </div>
          ) : view === "cartas" ? (
            <CartasView data={data} effective={collection.effective} initialQ={query || (view === "cartas" ? search.trim() : "")} onOpenCard={openCard} />
          ) : view === "coleccion" ? (
            <ColeccionView data={data} collection={collection} username={galleryUser} onOpenCard={openCard} />
          ) : view === "sobres" ? (
            <SobresView data={data} effective={collection.effective} initialSetId={expansion} onOpenCard={openCard} />
          ) : (
            <PanelView data={data} owned={collection.owned} effective={collection.effective} recent={collection.recent}
              loggedIn={collection.loggedIn} go={nav} can={can} onGallery={goGallery} />
          )}
        </div>
      </div>

      {drawer && (
        <TcgCardDrawer
          card={drawer.card} list={drawer.list} count={collection.effective(drawer.card.id)}
          editable={drawerEditable}
          labels={{
            prev: t("app.drawer.prev"), next: t("app.drawer.next"), close: t("app.drawer.close"),
            inCollection: t("app.drawer.inCollection"), owned: t("app.drawer.owned"), notOwned: t("app.drawer.notOwned"),
            number: t("app.drawer.number"), expansion: t("app.drawer.expansion"), type: t("app.drawer.type"),
            hp: t("app.drawer.hp"), weakness: t("app.drawer.weakness"), retreat: t("app.drawer.retreat"),
            availableIn: t("app.drawer.availableIn"), illustrator: t("app.drawer.illustrator"),
          }}
          onAdd={(c) => collection.setChange(c.id, 1)}
          onRemove={(c) => collection.setChange(c.id, -1)}
          onNav={(c) => setDrawer((d) => (d ? { ...d, card: c } : d))}
          onClose={() => setDrawer(null)}
        />
      )}
    </div>
  )
}
