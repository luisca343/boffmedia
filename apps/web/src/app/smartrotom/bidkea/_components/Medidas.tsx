import { useTranslations } from "next-intl"

export interface MedidasProps {
  /** Width, height and depth in blocks, from the catalogue: never measured from the model. */
  w: number
  h: number
  d: number
}

/**
 * The «Medidas» block of the piece panel: Ancho, Alto, Fondo in blocks and the floor it takes up. At
 * in-game height it is one mono line, «3 × 2 × 3 bl.», the stage's «Escala» showing the size instead.
 */
export function Medidas({ w, h, d }: MedidasProps) {
  const t = useTranslations("bidkea.medidas")
  const tCard = useTranslations("bidkea.catalogo.card")
  const cells = [
    { id: "width", label: t("width"), value: w },
    { id: "height", label: t("height"), value: h },
    { id: "depth", label: t("depth"), value: d },
  ]
  return (
    <section aria-label={t("title")} className="border-t-2 border-bk-ink pt-2 bkq-short:flex bkq-short:items-baseline bkq-short:gap-2 bkq-short:pt-1.5">
      <h3 className="font-bk text-xs font-extrabold uppercase tracking-[.06em]">{t("title")}</h3>
      <span className="hidden font-bk-mono text-[13px] font-medium bkq-short:inline">
        {tCard("dims", { w, h, d })} {t("unit")}
      </span>
      <dl className="my-1.5 flex bkq-short:hidden">
        {cells.map((cell) => (
          <div key={cell.id} className="flex-1 border-l border-bk-line pl-2 first:border-l-0 first:pl-0">
            <dt className="text-xs text-bk-dim">{cell.label}</dt>
            <dd className="m-0 text-[22px] font-extrabold leading-none">
              {cell.value} <small className="text-xs font-semibold text-bk-dim">{t("unit")}</small>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-bk-dim bkq-short:hidden">
        {t("floor", { w, d })} {t("hint")}
      </p>
    </section>
  )
}
