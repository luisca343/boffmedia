"use client"

import { useLocale, useTranslations } from "next-intl"
import { formatNumber } from "@boffmedia/ui/format"
import { intlLocale } from "@boffmedia/ui/locale"
import type { ChannelInfo } from "../../types"
import { formatLongDate } from "../../_utils/youtube"

function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([intlLocale(locale)], { type: "region" }).of(code) ?? ""
  } catch {
    return ""
  }
}

/** "Acerca del canal": the description and the facts YouTube supplies. A fact YouTube did not send is not drawn. */
export function ChannelAbout({ channel }: { channel: ChannelInfo }) {
  const t = useTranslations("mewtube.channel")
  const locale = useLocale()
  const joined = formatLongDate(channel.snippet.publishedAt, locale)
  const country = channel.snippet.country ? countryName(channel.snippet.country, locale) : ""
  const videos = Number(channel.statistics.videoCount)
  const views = Number(channel.statistics.viewCount)
  const facts: Array<{ label: string; value: string }> = []
  if (joined) facts.push({ label: t("joined"), value: joined })
  if (country) facts.push({ label: t("country"), value: country })
  if (Number.isFinite(videos)) facts.push({ label: t("videosFact"), value: formatNumber(videos, locale) })
  if (Number.isFinite(views)) facts.push({ label: t("totalViews"), value: formatNumber(views, locale) })
  const description = channel.snippet.description?.trim()
  if (!description && facts.length === 0) return null

  return (
    <section
      aria-labelledby="mtb-about"
      className="flex min-w-0 flex-[1_1_420px] flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(170px,auto)] lg:items-start lg:gap-x-8 lg:gap-y-3"
    >
      <h2 id="mtb-about" className="m-0 font-mtb-display text-mtb-h3 text-mtb-ink lg:col-span-full">
        {t("about")}
      </h2>
      {description && (
        <p className="m-0 max-w-[62ch] whitespace-pre-line text-mtb-prose text-mtb-ink-2 [overflow-wrap:anywhere]">{description}</p>
      )}
      {facts.length > 0 && (
        <dl className="m-0 grid gap-x-6 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))] lg:grid-cols-1">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="flex flex-col gap-0.5 border-t border-mtb-line py-2.5 lg:first:border-t-0 lg:first:pt-0.5"
            >
              <dt className="text-mtb-meta text-mtb-ink-3">{fact.label}</dt>
              <dd className="m-0 text-mtb-body font-semibold tabular-nums text-mtb-ink">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
