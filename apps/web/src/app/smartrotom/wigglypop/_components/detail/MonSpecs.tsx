"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpMon } from "../../_types/market.types"
import { STAT_KEYS, STAT_LABEL_KEY } from "../../_utils/typeColors"

/**
 * Pixelmon ships translation-key-ish strings ("item.pixelmon.leftovers"). Capitalises the
 * first letter of each word, Unicode-aware: an ASCII `\b\w` reads «ó» as a word break and
 * wrote «Garra DragóN».
 */
export function prettyItem(raw: string): string {
  const leaf = raw.split(".").pop() ?? raw
  return leaf.replace(/_/g, " ").replace(/(^|\s)(\p{L})/gu, (_m, sp: string, c: string) => sp + c.toUpperCase())
}

/** ♂ / ♀ for the title line; genderless shows nothing. */
export function genderSymbol(g: WpMon["gender"]): string {
  return g === "male" ? "♂" : g === "female" ? "♀" : ""
}

/**
 * What the buyer is really buying, in three blocks: the sheet (ability, nature, held item,
 * ball, IV total), the six stats with IV and EV, and the moves, plus where it comes from.
 * Every figure is the server's snapshot of the listing's Pokémon.
 */
export function MonSpecs({ mon }: { mon: WpMon }) {
  const t = useTranslations("wigglypop")
  const maxStat = Math.max(1, ...mon.stats)
  const ivSum = mon.ivs.reduce((a, b) => a + b, 0)

  return (
    <>
      <section className="wp-sec">
        <h2>{t("specs.sheetHeading")}</h2>
        <div className="wp-kv">
          <div>
            <small>{t("specs.ability")}</small>
            <b>{mon.ability}</b>
          </div>
          <div>
            <small>{t("specs.nature")}</small>
            <b>{mon.nature}</b>
          </div>
          <div>
            <small>{t("specs.item")}</small>
            <b>{mon.heldItem ? prettyItem(mon.heldItem) : t("specs.none")}</b>
          </div>
          <div>
            <small>{t("specs.ball")}</small>
            <b>{mon.ball ? prettyItem(mon.ball) : "—"}</b>
          </div>
          <div>
            <small>{t("specs.totalIvs")}</small>
            <b style={mon.ivPct >= 90 ? { color: "rgb(var(--wp-money))" } : undefined}>
              {t("specs.totalIvsValue", { pct: mon.ivPct, sum: ivSum })}
            </b>
          </div>
        </div>
      </section>

      <section className="wp-sec">
        <h2>{t("specs.statsTitle")}</h2>
        <div className="wp-col" style={{ gap: 4 }}>
          {STAT_KEYS.map((k, i) => {
            const iv = mon.ivs[i]
            const ev = mon.evs[i] ?? 0
            return (
              <div key={k} className="wp-stat">
                <span className="wp-muted">{t(STAT_LABEL_KEY[k])}</span>
                <b className="wp-num">{mon.stats[i] ?? "—"}</b>
                <span className="wp-bar">
                  <i style={{ width: `${Math.min(100, Math.round(((mon.stats[i] ?? 0) / maxStat) * 100))}%` }} />
                </span>
                <span className={cn("wp-iv wp-num", iv === 31 && "wp-max")}>{t("specs.ivValue", { value: iv ?? "—" })}</span>
                <span className="wp-ev wp-num">{ev > 0 ? t("specs.evValue", { value: ev }) : ""}</span>
              </div>
            )
          })}
        </div>
      </section>

      {(mon.moves.length > 0 || mon.ot || mon.caughtIn) && (
        <section className="wp-sec">
          <h2>{t("specs.movesHeading")}</h2>
          {mon.moves.length > 0 && (
            <div className="wp-moves">
              {mon.moves.map((mv) => (
                <span key={mv}>{prettyItem(mv)}</span>
              ))}
            </div>
          )}
          {(mon.ot || mon.caughtIn) && (
            <span className="wp-faint" style={{ fontSize: 12.5 }}>
              {[mon.ot && t("specs.otPrefix", { ot: mon.ot }), mon.caughtIn && t("specs.caughtInPrefix", { place: mon.caughtIn })]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
        </section>
      )}
    </>
  )
}
