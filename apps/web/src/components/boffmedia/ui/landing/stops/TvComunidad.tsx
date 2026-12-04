"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { Button, Icon, type IconName } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { CTA_ROW, GLARE, HUD_FRAME, HudSweep, PRI_GLOW } from "../landing-shared"
import { DISCORD, TV3_STATS_FLOOR } from "../landing-data"
import { useSiteActivity, useSiteStats } from "@/hooks/community/useCommunity"
import { useFormat } from "@boffmedia/ui/useFormat"
import { findToolEntryById, getToolHref, isToolEntryVisible } from "@/data/games"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"

interface Place {
  key: "forum" | "raffles" | "achievements" | "calendar"
  href: string
  icon: IconName
}

/** Where the community actually lives. Sorteos follows its tool gate, like the nav. */
function usePlaces(): Place[] {
  const view = useToolAccessView()
  return React.useMemo(() => {
    const raffles = findToolEntryById("misc.sorteos")
    return [
      { key: "forum", href: "/foro", icon: "message" },
      ...(raffles && isToolEntryVisible(raffles, view) ? [{ key: "raffles", href: getToolHref("otros", "sorteos"), icon: "gift" } as Place] : []),
      { key: "achievements", href: "/logros", icon: "medal" },
      { key: "calendar", href: "/calendario", icon: "calendar" },
    ] as Place[]
  }, [view])
}

export function TvComunidad() {
  const t = useTranslations("boffmedia.landing.comunidad")
  const { number: formatNumber } = useFormat()
  const { activity } = useSiteActivity(6)
  const { stats } = useSiteStats()
  const places = usePlaces()
  // Real activity only. The four editorial lines that used to stand in here
  // named people who never did those things ("AxelCraft ganó un combate
  // ranked"), which is worse than an empty ticker — so an empty feed now says
  // so instead of inventing one.
  const feed = activity.slice(0, 4).map((a) =>
    a.type === "achievement"
      ? { k: "win", t: t("feedAchievement", { actor: a.actor, name: a.name }), ln: "border-l-ok", tp: "bg-ok" }
      : { k: "join", t: t("feedJoin", { actor: a.actor, name: a.name }), ln: "border-l-signal", tp: "bg-signal" },
  )

  // Real competitor count feeds the lead; drops the clause while stats load so
  // no number is fabricated — and below TV3_STATS_FLOOR too, where a true count
  // undersells the site more than the count-free sentence does.
  const lead =
    stats && stats.participants >= TV3_STATS_FLOOR.participants
      ? t("leadWithParticipants", { count: formatNumber(stats.participants) })
      : t("leadNoParticipants")

  return (
    <TvCP
      id="tv-cp5"
      n="05"
      side="l"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={lead}
    >
      <div
        data-glare
        className={cn(
          "relative border border-solid border-line px-6 pb-6 pt-[1.375rem] backdrop-blur-[6px] [background:rgba(10,12,16,0.5)] cut-bl cut-edge-bl [--cut-e:16px] [[data-theme=light]_&]:[background:rgba(255,255,255,0.55)]",
          GLARE,
          HUD_FRAME,
        )}
      >
        <HudSweep />
        {feed.length > 0 && (
          <ul className="m-0 mb-[1.125rem] grid list-none gap-2 p-0">
            {feed.map((f, i) => (
              <li
                key={i}
                className={cn(
                  "flex items-center gap-2.5 border-l-2 border-solid bg-panel px-3 py-[0.5625rem] font-body text-13 font-medium leading-[1.3] text-txt",
                  f.ln,
                )}
              >
                <i className={cn("h-[0.4375rem] w-[0.4375rem] flex-none rounded-full", f.tp)} aria-hidden="true" />
                {f.t}
              </li>
            ))}
          </ul>
        )}
        <ul className="m-0 mb-[1.25rem] grid list-none grid-cols-2 gap-2 p-0 max-[420px]:grid-cols-1">
          {places.map((p) => (
            <li key={p.key} className="[&:last-child:nth-child(odd)]:col-span-full">
              <Link
                href={p.href}
                className="group/place flex h-full items-start gap-3 border border-solid border-line bg-panel px-3.5 py-3 no-underline transition-[background,border-color] duration-[140ms] cut-tag cut-tag-edge [--cut-line:var(--line)] [--cut-tag:8px] hover:border-[rgba(var(--zr),var(--zg),var(--zb),0.55)] hover:bg-panel-2 focus-edge"
              >
                <Icon name={p.icon} size={18} className="mt-px flex-none text-[rgba(var(--zr),var(--zg),var(--zb),1)] transition-colors duration-[260ms]" />
                <span className="flex min-w-0 flex-col gap-1">
                  <b className="font-display text-15 font-bold uppercase leading-none tracking-text text-txt">{t(`places.${p.key}.n`)}</b>
                  <small className="font-body text-12 leading-[1.4] text-txt-muted">{t(`places.${p.key}.d`)}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className={CTA_ROW}>
          <Button variant="pri" iconRight="arrow" href="/community" className={PRI_GLOW}>
            {t("ctaJoin")}
          </Button>
          <Button href={DISCORD}>{t("ctaDiscord")}</Button>
        </div>
      </div>
    </TvCP>
  )
}
