"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import type { TwitchStream } from "../../types"
import { MEWTWITCH_BASE, twitchThumb, uptimeClock } from "../../_utils/twitch"
import { CAPS } from "./Caps"
import { cx } from "./cx"
import { ViewerBar } from "./ViewerBar"

const LINK = "block min-h-8 truncate leading-8 transition-colors hover:text-mtw-pick-soft"
const TH = cx(CAPS, "h-9 px-2 text-left text-mtw-ink-3 first:pl-4 last:pr-4")
const TD = "px-2 first:pl-4 last:pr-4"

/**
 * The directory as a real table (D-23): column headers with scope, fixed column
 * widths, a horizontal scroll container. The title cell is the primary link;
 * channel and category are their own links; no row-wide link. `rank` adds the
 * # column (home and category page; search leaves it out).
 */
export function StreamTable({ streams, rank, label }: { streams: TwitchStream[]; rank?: boolean; label: string }) {
  const t = useTranslations("mewtwitch.table")
  const { number } = useFormat()
  const max = streams.reduce((m, s) => Math.max(m, s.viewer_count), 0)

  return (
    <div className="overflow-x-auto border border-mtw-line bg-mtw-surface">
      <table aria-label={label} className={cx("w-full table-fixed border-collapse", rank ? "min-w-[820px]" : "min-w-[800px]")}>
        <colgroup>
          {rank && <col className="w-[44px]" />}
          <col className="w-[96px]" />
          <col className="w-[18%]" />
          <col />
          <col className="w-[18%]" />
          <col className="w-[120px]" />
          <col className="w-[92px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-mtw-line">
            {rank && (
              <th scope="col" className={TH}>
                {t("rank")}
              </th>
            )}
            <th scope="col" className={TH}>
              <span className="sr-only">{t("preview")}</span>
            </th>
            <th scope="col" className={TH}>
              {t("channel")}
            </th>
            <th scope="col" className={TH}>
              {t("title")}
            </th>
            <th scope="col" className={TH}>
              {t("category")}
            </th>
            <th scope="col" className={cx(TH, "text-right")}>
              {t("viewers")}
            </th>
            <th scope="col" className={cx(TH, "text-right")}>
              {t("time")}
            </th>
          </tr>
        </thead>
        <tbody>
          {streams.map((s, i) => (
            <tr key={s.id} className="h-mtw-row border-b border-mtw-line-row last:border-b-0">
              {rank && <td className={cx(TD, "font-mtw-mono text-mtw-num text-mtw-ink-3")}>{i + 1}</td>}
              <td className={TD}>
                <img
                  src={twitchThumb(s.thumbnail_url, 160, 90)}
                  alt=""
                  loading="lazy"
                  className="block h-[45px] w-20 bg-mtw-select object-cover"
                />
              </td>
              <td className={TD}>
                <Link href={`${MEWTWITCH_BASE}/user/${s.user_login}`} className={cx(LINK, "text-mtw-body font-semibold text-mtw-ink")}>
                  {s.user_name}
                </Link>
              </td>
              <td className={TD}>
                <Link href={`${MEWTWITCH_BASE}/stream/${s.user_login}`} className={cx(LINK, "text-mtw-meta text-mtw-ink-2")}>
                  {s.title}
                </Link>
              </td>
              <td className={TD}>
                {s.game_id ? (
                  <Link href={`${MEWTWITCH_BASE}/game/${s.game_id}`} className={cx(LINK, "text-mtw-meta text-mtw-pick-text")}>
                    {s.game_name}
                  </Link>
                ) : (
                  <span className="block truncate text-mtw-meta text-mtw-ink-3">{s.game_name}</span>
                )}
              </td>
              <td className={TD}>
                <ViewerBar value={s.viewer_count} max={max} display={number(s.viewer_count)} />
              </td>
              <td className={cx(TD, "text-right font-mtw-mono text-mtw-num text-mtw-ink-3")}>{uptimeClock(s.started_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
