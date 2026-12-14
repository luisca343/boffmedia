"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { useAmbientes, useCatalogue } from "../_hooks/queries"
import { featuredAmbiente, priceAmbiente } from "../_utils/ambientes"
import { fmtMoney } from "../_utils/money"
import { ambienteStillUrl } from "./AmbienteScene"
import { BTN } from "./classes"
import { BIDKEA_BASE } from "./TopBar"

/**
 * «Ambiente destacado» above the Catálogo grid: the featured ambiente (or the first) as its still,
 * name, «N piezas, <sum>.» and «Ver el ambiente». Only on the full grid: hidden while searching or
 * filtering by a room (`hidden`), at in-game height and under 760 wide, and when there is none
 * (RF-54). A still only: the scene loads on the ambiente's own page.
 */
export function FeaturedAmbiente({ hidden }: { hidden: boolean }) {
  const t = useTranslations("bidkea.ambientes.featured")
  const ambientes = useAmbientes()
  const catalogue = useCatalogue()
  const ambiente = featuredAmbiente(ambientes.data ?? [])
  if (hidden || !ambiente || !catalogue.data) return null
  const { count, total } = priceAmbiente(ambiente, catalogue.data)
  const href = `${BIDKEA_BASE}/ambientes/${ambiente.slug}`

  return (
    <section
      aria-labelledby="bk-featured"
      className="mb-3.5 flex min-h-[150px] items-stretch border border-bk-line bg-bk-paper bkq-narrow:hidden bkq-short:hidden"
    >
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-5 py-[18px]">
        <span className="text-xs font-extrabold uppercase tracking-[.06em]">{t("label")}</span>
        <h2 id="bk-featured" className="font-bk text-2xl font-extrabold leading-[1.1] tracking-[-.02em]">
          {ambiente.name}
        </h2>
        <p className="text-bk-dim">{t("summary", { description: ambiente.description, count, total: fmtMoney(total) })}</p>
        <div className="mt-1">
          <Link href={href} className={BTN}>
            {t("open")}
          </Link>
        </div>
      </div>
      <div className="relative w-[46%] max-w-[420px] flex-none overflow-hidden bg-bk-bg">
        <img src={ambienteStillUrl(ambiente.slug)} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
      </div>
    </section>
  )
}
