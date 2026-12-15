"use client"

import { useMemo } from "react"
import Link from "next/link"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { useAccount, useCatalogue, useWardrobe } from "../_hooks/queries"
import { useDateLabel } from "../_hooks/useFormat"
import { useBasketStore } from "../_stores/basketStore"
import type { PbGarment, PbWardrobeItem } from "../_types"
import { groupBySlot, isArchived } from "../_utils/shop"
import { accentStyle, GarmentStill } from "../_components/GarmentCard"
import { EmptyState, SkeletonGrid } from "../_components/states"

/** A wardrobe row: the garment, how it was got and whether it is still waiting in Recogida. */
interface OwnedRow {
  garment: PbGarment
  item: PbWardrobeItem
}

/** Armario: everything the player owns, by body part. */
export default function ArmarioPage() {
  const t = useTranslations("pullbewear")
  const account = useAccount()
  const catalogue = useCatalogue()
  const wardrobe = useWardrobe()
  const dateLabel = useDateLabel()
  const openGarment = useBasketStore((s) => s.openGarment)

  const rows = useMemo<OwnedRow[]>(() => {
    const byId = new Map((catalogue.data?.garments ?? []).map((g) => [g.id, g]))
    return (wardrobe.data ?? [])
      .map((item) => ({ item, garment: byId.get(item.garmentId) }))
      .filter((r): r is OwnedRow => r.garment != null)
  }, [catalogue.data, wardrobe.data])
  const groups = useMemo(() => groupBySlot(rows.map((r) => ({ ...r, slot: r.garment.slot }))), [rows])
  const collections = useMemo(() => new Map((catalogue.data?.collections ?? []).map((c) => [c.id, c])), [catalogue.data])

  const gate =
    account.state === "signedOut" ? (
      <EmptyState title={t("states.signedOut.title")} text={t("states.signedOut.text")}>
        <button type="button" className="pb-btn pri" onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}>
          {t("states.signedOut.cta")}
        </button>
      </EmptyState>
    ) : account.state === "unlinked" ? (
      <EmptyState title={t("states.unlinked.title")} text={t("states.unlinked.text")} />
    ) : null

  const loading = account.state === "loading" || catalogue.isPending || wardrobe.isPending
  const failed = catalogue.isError || wardrobe.isError

  return (
    <div className="pb-scroll">
      <div className="pb-head">
        <h1 className="pb-h1">{t("armario.title")}</h1>
        <p>{t("armario.text")}</p>
        <span className="pb-sp" />
        {rows.length > 0 ? <span className="pb-mono">{t("armario.count", { count: rows.length })}</span> : null}
      </div>

      {gate ??
        (loading ? (
          <SkeletonGrid count={4} />
        ) : failed ? (
          <EmptyState alert title={t("states.error.title")} text={t("states.error.text")}>
            <button
              type="button"
              className="pb-btn pri"
              onClick={() => {
                void catalogue.refetch()
                void wardrobe.refetch()
              }}
            >
              {t("states.error.retry")}
            </button>
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState title={t("armario.empty.title")} text={t("armario.empty.text")}>
            <Link href="/smartrotom/pullbewear" className="pb-btn pri">
              {t("armario.empty.cta")}
            </Link>
          </EmptyState>
        ) : (
          <div className="pb-wardrobe">
          {groups.map((group) => (
            <section key={group.slot} aria-labelledby={`pb-arm-${group.slot}`} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 className="pb-sec" id={`pb-arm-${group.slot}`}>
                {t(`tienda.slots.${group.slot}`)}
              </h2>
              {group.items.length === 0 ? (
                <p className="pb-dim">{t("armario.slotEmpty")}</p>
              ) : (
                <div className="pb-grid">
                  {group.items.map(({ garment, item }) => (
                    <article key={garment.id} className="pb-card" style={accentStyle(collections.get(garment.collectionId))}>
                      <button type="button" className="pb-hit" onClick={() => openGarment(garment.id)} aria-label={t("armario.open", { name: garment.name })} />
                      <div className="pb-pic">
                        {isArchived(collections.get(garment.collectionId)) ? <span className="pb-flag ink">{t("archive.flag")}</span> : null}
                        <GarmentStill garment={garment} />
                      </div>
                      <div className="pb-card-b">
                        <span className="pb-mono">
                          {collections.get(garment.collectionId)?.name ?? ""} ·{" "}
                          {item.origin === "regalo" && item.giverName ? t("gift.from", { name: item.giverName }) : t(`armario.origin.${item.origin}`)}
                        </span>
                        <b className="pb-name">{garment.name}</b>
                        <span className="pb-mono">{dateLabel(item.createdAt)}</span>
                        {item.origin === "regalo" && item.note ? <p className="pb-quote">«{item.note}»</p> : null}
                        <div className="pb-card-f">
                          <span className={`pb-st${item.state === "pending" ? " wait" : ""}`}>
                            {t(item.state === "pending" ? "armario.mark.pending" : "armario.mark.delivered")}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
          </div>
        ))}
    </div>
  )
}
