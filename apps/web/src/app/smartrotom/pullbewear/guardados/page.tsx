"use client"

import { useMemo } from "react"
import Link from "next/link"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { useAccount, useCatalogue, useOwnedIds, useSaved } from "../_hooks/queries"
import { useBasketStore } from "../_stores/basketStore"
import type { PbGarment } from "../_types"
import { GarmentCard } from "../_components/GarmentCard"
import { EmptyState, SkeletonGrid } from "../_components/states"

/** Guardados: the garments the player marked with the heart, newest first. They stay until removed. */
export default function GuardadosPage() {
  const t = useTranslations("pullbewear")
  const account = useAccount()
  const catalogue = useCatalogue()
  const saved = useSaved()
  const owned = useOwnedIds()
  const basket = useBasketStore((s) => s.basket)
  const openGarment = useBasketStore((s) => s.openGarment)
  const add = useBasketStore((s) => s.add)

  const garments = useMemo<PbGarment[]>(() => {
    const byId = new Map((catalogue.data?.garments ?? []).map((g) => [g.id, g]))
    return (saved.list ?? []).map((i) => byId.get(i.garmentId)).filter((g): g is PbGarment => g != null)
  }, [catalogue.data, saved.list])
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

  const loading = account.state === "loading" || catalogue.isPending || saved.isPending
  const failed = catalogue.isError || saved.isError

  return (
    <div className="pb-scroll">
      <div className="pb-head">
        <h1 className="pb-h1">{t("saved.title")}</h1>
        <p>{t("saved.text")}</p>
        <span className="pb-sp" />
        {garments.length > 0 ? <span className="pb-mono">{t("saved.count", { count: garments.length })}</span> : null}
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
                saved.refetch()
              }}
            >
              {t("states.error.retry")}
            </button>
          </EmptyState>
        ) : garments.length === 0 ? (
          <EmptyState title={t("saved.empty.title")} text={t("saved.empty.text")}>
            <Link href="/smartrotom/pullbewear" className="pb-btn pri">
              {t("saved.empty.cta")}
            </Link>
          </EmptyState>
        ) : (
          <div className="pb-grid">
            {garments.map((g) => (
              <GarmentCard
                key={g.id}
                garment={g}
                collection={collections.get(g.collectionId)}
                owned={owned.has(g.id)}
                inBasket={basket.lines.includes(g.id)}
                onOpen={openGarment}
                onAdd={add}
                saved
                onToggleSave={saved.toggle}
              />
            ))}
          </div>
        ))}
    </div>
  )
}
