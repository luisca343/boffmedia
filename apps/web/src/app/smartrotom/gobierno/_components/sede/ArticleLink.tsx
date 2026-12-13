"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { articleHref } from "../../_utils/normativa"

/** «Art. 2.4», linking to that article in Sede › Normativa. Used wherever a fine says which rule it cites. */
export function ArticleLink({ number }: { number: string }) {
  const t = useTranslations("boletin.sede.normativa")
  return (
    <Link href={articleHref(number)} aria-label={t("openArticle", { number })}>
      {t("article", { number })}
    </Link>
  )
}
