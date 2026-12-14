"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useAccount, useCatalogue, useOwnedIds, usePlayerSkin, useWardrobe } from "../_hooks/queries"
import { useBasketStore } from "../_stores/basketStore"
import { PB_SLOTS, type PbSet } from "../_types"
import { setsOf } from "../_utils/sets"
import { fmtMoney } from "../_utils/shop"
import { summarize, useLookStore, wornGarments } from "../_utils/probador"
import { PbViewer } from "../_components/PbViewer"
import { SlotRow } from "../_components/SlotRow"
import { EmptyState, SkeletonGrid } from "../_components/states"
import { PbIcon } from "../_components/ui/PbIcon"

/**
 * Probador: pieces from any slot, owned or not, worn together on the player's own skin. What is
 * not yet theirs is named and totalled in the footer, and one button puts it in the Cesta. A look
 * is never saved: it lives in memory while the player moves around the app.
 */
export default function ProbadorPage() {
  const t = useTranslations("pullbewear")
  const account = useAccount()
  const catalogue = useCatalogue()
  const wardrobe = useWardrobe()
  const owned = useOwnedIds()
  const skin = usePlayerSkin(account.uuid)

  const look = useLookStore((s) => s.look)
  const wear = useLookStore((s) => s.wear)
  const clear = useLookStore((s) => s.clear)
  const garmentById = useMemo(() => new Map((catalogue.data?.garments ?? []).map((g) => [g.id, g])), [catalogue.data])
  const basket = useBasketStore((s) => s.basket)
  const add = useBasketStore((s) => s.add)
  const openCesta = useBasketStore((s) => s.openCesta)

  const garments = catalogue.data?.garments
  const collections = useMemo(() => new Map((catalogue.data?.collections ?? []).map((c) => [c.id, c])), [catalogue.data])
  const worn = useMemo(() => (garments ? wornGarments(look, garments) : []), [look, garments])
  const summary = useMemo(() => (catalogue.data ? summarize(look, owned, catalogue.data) : null), [look, owned, catalogue.data])

  // A signed-in player's armario decides which pieces are theirs, so it has to be known before any total is shown.
  const needsWardrobe = account.state === "ready" || account.state === "loading"
  const loading = catalogue.isPending || (needsWardrobe && wardrobe.isPending && !wardrobe.isError)
  const wardrobeFailed = account.state === "ready" && wardrobe.isError

  const missing = summary?.missing ?? []
  const archived = summary?.archived ?? []
  const allInBasket = missing.length > 0 && missing.every((g) => basket.lines.includes(g.id))
  const addMissing = () => {
    const fresh = missing.filter((g) => !basket.lines.includes(g.id))
    for (const g of fresh) add(g.id)
    toast(t("probador.added", { count: fresh.length }), "success", 3200)
  }

  const sets = setsOf(catalogue.data)
  const setWorn = (set: PbSet) => set.items.every((i) => look[garmentById.get(i.garmentId)?.slot ?? "cabeza"] === i.garmentId)
  // A set is tried on whole: what was worn before comes off.
  const wearSet = (set: PbSet) => {
    clear()
    if (setWorn(set)) return
    for (const i of set.items) {
      const g = garmentById.get(i.garmentId)
      if (g) wear(g.slot, g.id)
    }
  }

  const bySlot = (slot: (typeof PB_SLOTS)[number]) => (garments ?? []).filter((g) => g.slot === slot)

  return (
    <div className="pb-pro">
      <h1 className="pb-vh">{t("probador.title")}</h1>
      {catalogue.isError ? (
        <EmptyState alert title={t("states.error.title")} text={t("states.error.text")}>
          <button type="button" className="pb-btn pri" onClick={() => void catalogue.refetch()}>
            {t("states.error.retry")}
          </button>
        </EmptyState>
      ) : (
        <>
          <div className="pb-pro-main">
            <div className="pb-pro-fig">
              <PbViewer garments={worn} skinUrl={skin.url} fallbackIsImage={false} fallback={<span className="pb-pro-ph" aria-hidden="true"><PbIcon name="probador" /></span>} />
            </div>
            <div className="pb-pro-side">
              <div className="pb-pro-bar">
                {skin.mannequin ? (
                  <p className="pb-note">
                    <PbIcon name="warn" />
                    <span>{account.state === "unlinked" ? t("probador.unlinked") : t("probador.guest")}</span>
                  </p>
                ) : null}
                {wardrobeFailed ? (
                  <p className="pb-note" role="alert">
                    <PbIcon name="warn" />
                    <span>{t("probador.wardrobeFailed")}</span>
                    <button type="button" className="pb-btn sm" onClick={() => void wardrobe.refetch()}>
                      {t("states.error.retry")}
                    </button>
                  </p>
                ) : null}
                <span className="pb-sp" />
                <button type="button" className="pb-btn sm" onClick={clear} disabled={worn.length === 0}>
                  {t("probador.clear")}
                </button>
              </div>
              <div className="pb-pro-slots">
                {!loading && sets.length > 0 ? (
                  <section className="pb-slot" aria-labelledby="pb-slot-sets">
                    <h2 className="pb-sec pb-slot-h" id="pb-slot-sets">
                      {t("sets.probador.title")}
                      <small>{t("sets.probador.hint")}</small>
                    </h2>
                    <div className="pb-chips" role="group" aria-labelledby="pb-slot-sets">
                      {sets.map((x) => (
                        <button key={x.id} type="button" className={`pb-chip${setWorn(x) ? " on" : ""}`} aria-pressed={setWorn(x)} onClick={() => wearSet(x)}>
                          {x.name}
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}
                {loading ? (
                  <SkeletonGrid count={3} />
                ) : (
                  PB_SLOTS.map((slot) => (
                    <SlotRow
                      key={slot}
                      slot={slot}
                      garments={bySlot(slot)}
                      selectedId={look[slot]}
                      owned={owned}
                      collections={collections}
                      onPick={(id) => wear(slot, id)}
                    />
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="pb-pro-foot">
            {!summary || summary.worn === 0 ? (
              <p className="pb-dim">{t("probador.empty")}</p>
            ) : (
              <>
                <dl className="pb-stats">
                  <div>
                    <dt className="pb-mono">{t("probador.stat.worn")}</dt>
                    <dd>{summary.worn}</dd>
                  </div>
                  <div>
                    <dt className="pb-mono">{t("probador.stat.mine")}</dt>
                    <dd>{summary.owned}</dd>
                  </div>
                  <div>
                    <dt className="pb-mono">{t("probador.stat.missing")}</dt>
                    <dd>{missing.length}</dd>
                  </div>
                </dl>
                <span className="pb-sp" />
                {missing.length === 0 ? (
                  archived.length === 0 ? <span className="pb-okt">{t("probador.allMine")}</span> : null
                ) : (
                  <>
                    <span className="pb-tag lg">
                      <span className="pb-vh">{t("probador.missingTotal")} </span>
                      {fmtMoney(summary.total)}
                    </span>
                    {allInBasket ? (
                      <button type="button" className="pb-btn pri" onClick={openCesta}>
                        {t("probador.seeBasket")}
                      </button>
                    ) : (
                      <button type="button" className="pb-btn pri" onClick={addMissing} disabled={wardrobeFailed}>
                        {t("probador.addMissing")}
                      </button>
                    )}
                  </>
                )}
                {archived.length > 0 ? (
                  <p className="pb-note" style={{ flex: "1 1 100%" }}>
                    <PbIcon name="archive" />
                    <span>{t("archive.footer", { count: archived.length })}</span>
                  </p>
                ) : null}
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
