"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { CAPTION, CARD_HIT, Icon, cn } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { CtCover } from "./CtCard"
import { CtStars } from "./CtAtoms"
import { ctRatingDist, type CtActivity, type CtGame } from "./catalog-util"

// Community rating histogram (deterministic per game). Mirrors .ct-dist.
export function CtRatingBars({ game, height = 66 }: { game: CtGame; height?: number }) {
  const { number } = useFormat()
  const dist = ctRatingDist(game)
  const max = Math.max(1, ...dist.counts)
  return (
    <div className="flex flex-col gap-[0.3125rem]">
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {dist.counts.map((c, i) => (
          <span key={i} className="relative flex h-full flex-1 items-end border border-solid border-line bg-panel-2" title={dist.buckets[i] + "★ · " + number(c)}>
            <span className="min-h-[2px] w-full transition-[height] duration-med ease-std [background:linear-gradient(180deg,var(--accent-bright),var(--accent))]" style={{ height: (c / max) * 100 + "%" }} />
          </span>
        ))}
      </div>
      <div className="flex items-center gap-[3px] text-txt-dim [&_svg]:flex-1">
        <Icon name="star" size={11} />
        <span className="flex-[4]" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Icon key={i} name="star" size={11} />
        ))}
      </div>
    </div>
  )
}

// A collection preview (fanned cover stack + meta). Mirrors .ct-listcard.
export function CtListCard({ list, games, onOpen }: { list: { title: string; desc?: string; system?: boolean }; games: CtGame[]; onOpen?: () => void }) {
  const t = useTranslations("common.catalog")
  const stack = games.slice(0, 5)
  const titleId = React.useId()
  return (
    <article className="group relative isolate flex gap-[0.875rem] border border-solid border-line bg-panel p-[0.875rem] transition-[border-color] duration-fast ease-std hover:border-accent-line">
      {onOpen && <button type="button" className={CARD_HIT} aria-labelledby={titleId} onClick={onOpen} />}
      <div className="pointer-events-none relative h-[5.25rem] w-[5.25rem] flex-none">
        {stack.length === 0 ? (
          <span className="grid h-full w-full place-items-center border border-dashed border-line-2 bg-panel-2 text-txt-dim">
            <Icon name="layers" size={22} />
          </span>
        ) : (
          stack.map((g, i) => (
            <span key={g.id} className="absolute top-0 w-[2.875rem] shadow-raise" style={{ left: i * 9, zIndex: i }}>
              <CtCover game={g} xs />
            </span>
          ))
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h4 id={titleId} className="font-body text-16/[1.15] font-bold text-txt group-hover:text-accent">{list.title}</h4>
          <span className={cn("border border-solid px-1.5 py-[3px]", CAPTION, list.system ? "border-line text-txt-muted" : "border-accent-line text-accent")}>{list.system ? t("systemList") : t("yourList")}</span>
        </div>
        {list.desc && <p className="my-[0.3125rem] line-clamp-2 font-body text-13/[1.4] font-medium text-txt-muted">{list.desc}</p>}
        <span className="inline-flex items-center gap-[0.3125rem] font-mono text-11/none font-semibold text-txt-dim">
          <Icon name="gamepad" size={12} />
          {games.length} {t("games", { count: games.length })}
        </span>
      </div>
    </article>
  )
}

// A feed entry — user · action · game · rating · optional review. Mirrors .ct-act.
export function CtActivityRow({ item, game, onOpen }: { item: CtActivity; game?: CtGame; onOpen?: (g: CtGame) => void }) {
  const t = useTranslations("common.catalog")
  const verb = item.verb || (item.status ? t(`status.${item.status}.verb`).toLowerCase() : t("defaultVerb"))
  return (
    <div className="relative isolate flex gap-3 border-b border-solid border-line px-1 py-[0.875rem]">
      <span className="grid size-8 flex-none place-items-center border border-solid border-line-2 bg-panel-2 font-mono text-11/none font-bold text-txt-muted">{(item.user || "AX").slice(0, 2).toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 font-body text-14/[1.45] font-medium text-txt-muted [&_b]:font-bold [&_b]:text-txt">
          <b>{item.user || "axelcraft"}</b> {verb}{" "}
          {game && onOpen ? (
            <button type="button" className="focus-ring relative z-local-2 font-semibold text-txt hover:text-accent" onClick={() => onOpen(game)}>
              {game.title}
            </button>
          ) : (
            <span className="font-semibold text-txt">{game ? game.title : t("aGame")}</span>
          )}
          {item.rating ? <CtStars value={item.rating} size={12} /> : null}
        </p>
        {item.review && <p className="mt-1.5 border-l-2 border-solid border-line-2 pl-2.5 font-body text-13/[1.5] font-medium text-txt-muted">“{item.review}”</p>}
        <span className={cn("mt-1.5 inline-block text-txt-dim", CAPTION)}>{item.time || t("justNow")}</span>
      </div>
      {game && <CtCover game={game} xs className="w-[2.125rem] flex-none self-start" />}
    </div>
  )
}
