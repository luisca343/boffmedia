"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { staticAssetUrl } from "@/lib/assets"
import { BTN, BTN_PRI } from "./classes"

/** The Bidoof-on-a-log app icon, reused as the empty-state art (gate note D11). */
export const BIDKEA_MARK = staticAssetUrl("/smartrotom/img/apps/bidkea.webp")

export interface BkEmptyProps {
  title: string
  body?: string
  action?: ReactNode
  /** role=alert for a failure the player did not ask for. */
  alert?: boolean
}

/**
 * The centred Bidoof block every empty and failed screen uses. The art is decorative and the block
 * reads complete without it (a missing image collapses, the text stays).
 */
export function BkEmpty({ title, body, action, alert = false }: BkEmptyProps) {
  return (
    <div role={alert ? "alert" : undefined} className="mx-auto flex max-w-[420px] flex-col items-center gap-2.5 px-5 py-10 text-center bkq-short:py-5">
      <img src={BIDKEA_MARK} alt="" width={88} height={88} className="h-[88px] w-[88px] grayscale-[.2] bkq-short:h-14 bkq-short:w-14" />
      <h2 className="font-bk text-xl font-extrabold">{title}</h2>
      {body ? <p className="text-bk-dim">{body}</p> : null}
      {action}
    </div>
  )
}

const SKELETON_CARDS = Array.from({ length: 10 }, (_, i) => i)

/** Ten placeholder cards while the catalogue loads; chips and sort are not drawn yet (RF-07). */
export function CatalogueSkeleton() {
  const t = useTranslations("bidkea.catalogo")
  return (
    <div
      aria-busy="true"
      aria-label={t("loading")}
      className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3 bkq-short:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] bkq-short:gap-2 bkq-phone:grid-cols-2 bkq-phone:gap-2"
    >
      {SKELETON_CARDS.map((i) => (
        <div key={i} className="border border-bk-line bg-bk-paper pb-3">
          <i className="block aspect-[4/3] animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
          <i className="mx-3 mb-1.5 mt-3 block h-3.5 w-3/5 animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
          <i className="mx-3 mb-3 block h-3 w-4/5 animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
          <i className="mx-3 block h-[22px] w-[72px] animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  )
}

/** The catalogue failed to load: «Reintentar» refetches the catalogue only (RF-08). */
export function CatalogueError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("bidkea.catalogo.error")
  return (
    <BkEmpty
      alert
      title={t("title")}
      body={t("body")}
      action={
        <button type="button" className={BTN_PRI} onClick={onRetry}>
          {t("retry")}
        </button>
      }
    />
  )
}

/** No active piece at all: the owner has not loaded the file yet. Not an error (RF-09). */
export function CatalogueEmptyStore() {
  const t = useTranslations("bidkea.catalogo.empty")
  return <BkEmpty title={t("title")} body={t("body")} />
}

/** A search or a room with zero matches; «Quitar filtros» resets both (RF-06). */
export function CatalogueNoResults({ query, onClear }: { query: string; onClear: () => void }) {
  const t = useTranslations("bidkea.catalogo.noResults")
  return (
    <BkEmpty
      title={query ? t("titleQuery", { query }) : t("titleRoom")}
      body={t("body")}
      action={
        <button type="button" className={BTN} onClick={onClear}>
          {t("clear")}
        </button>
      }
    />
  )
}
