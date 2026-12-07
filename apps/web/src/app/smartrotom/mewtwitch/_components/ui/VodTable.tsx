"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import type { TwitchVideo } from "../../types"
import { formatDuration } from "../../_utils/format"
import { MEWTWITCH_BASE, twitchThumb } from "../../_utils/twitch"
import { CAPS } from "./Caps"
import { cx } from "./cx"

const TH = cx(CAPS, "h-9 px-2 text-left text-mtw-ink-3 first:pl-4 last:pr-4")
const TD = "px-2 first:pl-4 last:pr-4"

/** 'Directos anteriores' (D-23): thumb, title link, relative date, duration. Real table, min width 600. */
export function VodTable({ videos, label }: { videos: TwitchVideo[]; label: string }) {
  const t = useTranslations("mewtwitch.table")
  const { timeAgoLong } = useFormat()
  return (
    <div className="overflow-x-auto border border-mtw-line bg-mtw-surface">
      <table aria-label={label} className="w-full min-w-[600px] table-fixed border-collapse">
        <colgroup>
          <col className="w-[96px]" />
          <col />
          <col className="w-[150px]" />
          <col className="w-[104px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-mtw-line">
            <th scope="col" className={TH}>
              <span className="sr-only">{t("preview")}</span>
            </th>
            <th scope="col" className={TH}>
              {t("title")}
            </th>
            <th scope="col" className={TH}>
              {t("date")}
            </th>
            <th scope="col" className={cx(TH, "text-right")}>
              {t("duration")}
            </th>
          </tr>
        </thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v.id} className="h-mtw-row border-b border-mtw-line-row last:border-b-0">
              <td className={TD}>
                <img
                  src={twitchThumb(v.thumbnail_url, 160, 90)}
                  alt=""
                  loading="lazy"
                  className="block h-[45px] w-20 bg-mtw-select object-cover"
                />
              </td>
              <td className={TD}>
                <Link
                  href={`${MEWTWITCH_BASE}/video/${v.id}`}
                  className="block min-h-8 truncate text-mtw-body font-semibold leading-8 text-mtw-ink transition-colors hover:text-mtw-pick-soft"
                >
                  {v.title}
                </Link>
              </td>
              <td className={cx(TD, "text-mtw-meta text-mtw-ink-2")}>{timeAgoLong(v.created_at)}</td>
              <td className={cx(TD, "text-right font-mtw-mono text-mtw-meta text-mtw-ink")}>{formatDuration(v.duration)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
