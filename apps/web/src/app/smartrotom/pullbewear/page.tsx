"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { useCatalogue, useOwnedIds, useSaved } from "./_hooks/queries"
import { useBasketStore } from "./_stores/basketStore"
import { PB_SLOTS } from "./_types"
import { filterSets, setsOf } from "./_utils/sets"
import { ALL_COLLECTIONS, ARCHIVE, filterGarments, isArchived, onSale, type SlotFilter } from "./_utils/shop"
import { CollectionBand } from "./_components/CollectionBand"
import { GarmentCard } from "./_components/GarmentCard"
import { SetCard } from "./_components/SetCard"
import { EmptyState, SkeletonGrid } from "./_components/states"
import { PbIcon } from "./_components/ui/PbIcon"

type ChipFilter = SlotFilter | "conjuntos"

const SLOT_CHIPS: ChipFilter[] = ["todo", ...PB_SLOTS, "conjuntos"]

/** Tienda: the running collections, the filters and the grid of garments. */
export default function TiendaPage() {
  const t = useTranslations("pullbewear")
  const catalogue = useCatalogue()
  const owned = useOwnedIds()
  const saved = useSaved()
  const basket = useBasketStore((s) => s.basket)
  const query = useBasketStore((s) => s.query)
  const setQuery = useBasketStore((s) => s.setQuery)
  const openGarment = useBasketStore((s) => s.openGarment)
  const openSet = useBasketStore((s) => s.openSet)
  const add = useBasketStore((s) => s.add)

  const [slot, setSlot] = useState<ChipFilter>("todo")
  const [collectionId, setCollectionId] = useState(ALL_COLLECTIONS)

  const collections = catalogue.data?.collections
  const garments = catalogue.data?.garments
  const byId = useMemo(() => new Map((collections ?? []).map((c) => [c.id, c])), [collections])
  const shown = useMemo(
    () => (garments && collections && slot !== "conjuntos" ? filterGarments(garments, collections, slot, collectionId, query) : []),
    [garments, collections, slot, collectionId, query],
  )
  const garmentsById = useMemo(() => new Map((garments ?? []).map((g) => [g.id, g])), [garments])
  const sets = setsOf(catalogue.data)
  const shownSets = useMemo(
    () => (collections && (slot === "todo" || slot === "conjuntos") ? filterSets(sets, collections, collectionId, ALL_COLLECTIONS, query) : []),
    [sets, collections, slot, collectionId, query],
  )
  const addMany = (ids: string[]) => ids.forEach((id) => add(id))
  const filtering = slot !== "todo" || collectionId !== ALL_COLLECTIONS || query.trim() !== ""
  const clear = () => {
    setSlot("todo")
    setCollectionId(ALL_COLLECTIONS)
    setQuery("")
  }

  const running = (collections ?? []).filter(onSale)
  const hasArchive = (collections ?? []).some(isArchived)
  const inArchive = collectionId === ARCHIVE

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
                  itemCount={garments!.filter((g) => g.collectionId === c.id).length + sets.filter((x) => x.collectionId === c.id).length}
                  onSee={setCollectionId}
                />
              ))
            : null}

          <div className="pb-tools">
            <div className="pb-chips" role="group" aria-label={t("tienda.slotsLabel")}>
              {SLOT_CHIPS.map((s) => (
                <button key={s} type="button" className={`pb-chip${slot === s ? " on" : ""}`} aria-pressed={slot === s} onClick={() => setSlot(s)}>
                  {s === "conjuntos" ? t("sets.chip") : t(`tienda.slots.${s}`)}
                </button>
              ))}
            </div>
            <span className="pb-sp" />
            <span className="pb-mono" role="status">
              {t("tienda.count", { count: shown.length + shownSets.length })}
            </span>
            {collections!.length > 1 || hasArchive ? (
              <label>
                <span className="pb-vh">{t("tienda.collection.label")}</span>
                <select className="pb-select" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                  <option value={ALL_COLLECTIONS}>{t("tienda.collection.all")}</option>
                  {collections!.filter((c) => !isArchived(c)).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  {hasArchive ? <option value={ARCHIVE}>{t("archive.filter")}</option> : null}
                </select>
              </label>
            ) : null}
          </div>

          {inArchive ? (
            <p className="pb-note">
              <PbIcon name="archive" />
              <span>
                <b>{t("archive.filter")}.</b> {t("archive.note")}
              </span>
            </p>
          ) : null}

          {shown.length + shownSets.length === 0 ? (
            <EmptyState title={t("tienda.noResults.title")} text={t("tienda.noResults.text")}>
              <button type="button" className="pb-btn" onClick={clear}>
                {t("tienda.noResults.clear")}
              </button>
            </EmptyState>
          ) : (
            <div className="pb-grid">
              {shownSets.map((x) => (
                <SetCard
                  key={`set:${x.id}`}
                  set={x}
                  collection={byId.get(x.collectionId)}
                  garments={garmentsById}
                  owned={owned}
                  basket={basket.lines}
                  onOpen={openSet}
                  onAdd={addMany}
                  hideFlag={inArchive}
                />
              ))}
              {shown.map((g) => (
                <GarmentCard
                  key={g.id}
                  garment={g}
                  collection={byId.get(g.collectionId)}
                  owned={owned.has(g.id)}
                  inBasket={basket.lines.includes(g.id)}
                  onOpen={openGarment}
                  onAdd={add}
                  saved={saved.enabled ? saved.isSaved(g.id) : undefined}
                  onToggleSave={saved.enabled ? saved.toggle : undefined}
                  hideFlag={inArchive}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
