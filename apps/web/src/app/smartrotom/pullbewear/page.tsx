"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { useCatalogue, useOwnedIds } from "./_hooks/queries"
import { useBasketStore } from "./_stores/basketStore"
import { PB_SLOTS } from "./_types"
import { ALL_COLLECTIONS, filterGarments, onSale, type SlotFilter } from "./_utils/shop"
import { CollectionBand } from "./_components/CollectionBand"
import { GarmentCard } from "./_components/GarmentCard"
import { EmptyState, SkeletonGrid } from "./_components/states"

const SLOT_CHIPS: SlotFilter[] = ["todo", ...PB_SLOTS]

/** Tienda: the running collections, the filters and the grid of garments. */
export default function TiendaPage() {
  const t = useTranslations("pullbewear")
  const catalogue = useCatalogue()
  const owned = useOwnedIds()
  const basket = useBasketStore((s) => s.basket)
  const query = useBasketStore((s) => s.query)
  const setQuery = useBasketStore((s) => s.setQuery)
  const openGarment = useBasketStore((s) => s.openGarment)
  const add = useBasketStore((s) => s.add)

  const [slot, setSlot] = useState<SlotFilter>("todo")
  const [collectionId, setCollectionId] = useState(ALL_COLLECTIONS)

  const collections = catalogue.data?.collections
  const garments = catalogue.data?.garments
  const byId = useMemo(() => new Map((collections ?? []).map((c) => [c.id, c])), [collections])
  const shown = useMemo(
    () => (garments && collections ? filterGarments(garments, collections, slot, collectionId, query) : []),
    [garments, collections, slot, collectionId, query],
  )
  const filtering = slot !== "todo" || collectionId !== ALL_COLLECTIONS || query.trim() !== ""
  const clear = () => {
    setSlot("todo")
    setCollectionId(ALL_COLLECTIONS)
    setQuery("")
  }

  const running = (collections ?? []).filter(onSale)

  return (
    <div className="pb-scroll">
      <h1 className="pb-vh">{t("tienda.title")}</h1>

      {catalogue.isPending ? (
        <SkeletonGrid />
      ) : catalogue.isError ? (
        <EmptyState alert title={t("states.error.title")} text={t("states.error.text")}>
          <button type="button" className="pb-btn pri" onClick={() => void catalogue.refetch()}>
            {t("states.error.retry")}
          </button>
        </EmptyState>
      ) : garments!.length === 0 ? (
        <EmptyState title={t("tienda.empty.title")} text={t("tienda.empty.text")} />
      ) : (
        <>
          {!filtering
            ? running.map((c) => (
                <CollectionBand
                  key={c.id}
                  collection={c}
                  garmentCount={garments!.filter((g) => g.collectionId === c.id).length}
                  onSee={setCollectionId}
                />
              ))
            : null}

          <div className="pb-tools">
            <div className="pb-chips" role="group" aria-label={t("tienda.slotsLabel")}>
              {SLOT_CHIPS.map((s) => (
                <button key={s} type="button" className={`pb-chip${slot === s ? " on" : ""}`} aria-pressed={slot === s} onClick={() => setSlot(s)}>
                  {t(`tienda.slots.${s}`)}
                </button>
              ))}
            </div>
            <span className="pb-sp" />
            <span className="pb-mono" role="status">
              {t("tienda.count", { count: shown.length })}
            </span>
            {collections!.length > 1 ? (
              <label>
                <span className="pb-vh">{t("tienda.collection.label")}</span>
                <select className="pb-select" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                  <option value={ALL_COLLECTIONS}>{t("tienda.collection.all")}</option>
                  {collections!.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>

          {shown.length === 0 ? (
            <EmptyState title={t("tienda.noResults.title")} text={t("tienda.noResults.text")}>
              <button type="button" className="pb-btn" onClick={clear}>
                {t("tienda.noResults.clear")}
              </button>
            </EmptyState>
          ) : (
            <div className="pb-grid">
              {shown.map((g) => (
                <GarmentCard
                  key={g.id}
                  garment={g}
                  collection={byId.get(g.collectionId)}
                  owned={owned.has(g.id)}
                  inBasket={basket.lines.includes(g.id)}
                  onOpen={openGarment}
                  onAdd={add}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
