"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { ambienteStillUrl } from "../_components/AmbienteScene"
import { BkEmpty, CatalogueError, CatalogueSkeleton } from "../_components/CatalogueStates"
import { BTN_PRI, FOCUS, H1_TAB, HEAD_P, HEAD_TAB, PRICE } from "../_components/classes"
import { BIDKEA_BASE } from "../_components/TopBar"
import { useAmbientes, useCatalogue } from "../_hooks/queries"
import { priceAmbiente } from "../_utils/ambientes"
import { fmtMoney } from "../_utils/money"

/**
 * Ambientes: one card per baked ambiente (its still, name, «N piezas» and the plain sum of its
 * pieces at today's prices). Stills only: a scene loads on its own page. The tab is hidden when
 * there is none; reached directly, the empty block says so (RF-50).
 */
export default function AmbientesPage() {
  const t = useTranslations("bidkea.ambientes")
  const ambientes = useAmbientes()
  const catalogue = useCatalogue()
  const list = ambientes.data

  let body: ReactNode
  if (ambientes.isPending || catalogue.isPending) body = <CatalogueSkeleton />
  else if (ambientes.isError)
    body = (
      <BkEmpty
        alert
        title={t("error.title")}
        body={t("error.body")}
        action={
          <button type="button" className={BTN_PRI} onClick={() => void ambientes.refetch()}>
            {t("error.retry")}
          </button>
        }
      />
    )
  else if (catalogue.isError) body = <CatalogueError onRetry={() => void catalogue.refetch()} />
  else if (!list || list.length === 0)
    body = (
      <BkEmpty
        title={t("empty.title")}
        body={t("empty.body")}
        action={
          <Link href={BIDKEA_BASE} className={BTN_PRI}>
            {t("empty.cta")}
          </Link>
        }
      />
    )
  else
    body = (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5 bkq-short:gap-2.5 bkq-phone:grid-cols-1">
        {list.map((ambiente) => {
          const { count, total } = priceAmbiente(ambiente, catalogue.data ?? [])
          return (
            <article
              key={ambiente.slug}
              className="relative flex flex-col border border-bk-line bg-bk-paper hover:border-bk-ink hover:shadow-[4px_4px_0_var(--bk-line)]"
            >
              <Link
                href={`${BIDKEA_BASE}/ambientes/${ambiente.slug}`}
                aria-label={t("open", { name: ambiente.name })}
                className={`absolute inset-0 z-[1] ${FOCUS}`}
              />
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-bk-bg bkq-short:aspect-[2/1]">
                <img src={ambienteStillUrl(ambiente.slug)} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
              </div>
              <div className="flex items-center gap-2.5 px-3.5 py-3 bkq-short:py-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <h2 className="truncate font-bk text-lg font-extrabold leading-[1.15]">{ambiente.name}</h2>
                  <span className="text-bk-dim">{t("count", { count })}</span>
                </div>
                <span className={PRICE}>{fmtMoney(total)}</span>
              </div>
            </article>
          )
        })}
      </div>
    )

  return (
    <>
      <div className={HEAD_TAB}>
        <h1 className={H1_TAB}>{t("title")}</h1>
        <p className={HEAD_P}>{t("intro")}</p>
      </div>
      {body}
    </>
  )
}
