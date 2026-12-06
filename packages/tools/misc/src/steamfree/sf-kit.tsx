"use client"

import * as React from "react"
import { Icon, Button, Modal, Seg, Badge, cn, CAPTION_11, CAPTION } from "@boffmedia/ui"
import { SteamArt, SteamGallery, SteamFact, platformList } from "../shared/steam-media"
import type { SteamGame } from "../shared/useFetchSteamData"
import type { SteamFreeGame } from "./useSteamFreeGames"
import { countdownFrom, type Countdown } from "./useSteamFreeV3"

export interface SfStrings {
  claim: string
  details: string
  close: string
  endsIn: string
  endsUnknown: string
  ended: string
  deadline: string
  keep: string
  keepNote: string
  weekend: string
  weekendNote: string
  saves: string
  reviews: string
  noReviews: string
  developer: string
  publisher: string
  release: string
  platforms: string
  genres: string
  officialSite: string
  tabInfo: string
  tabMedia: string
  detailLoading: string
  viewSteam: string
  mediaN: (n: number) => string
}

/* ── countdown ────────────────────────────────────────────────────────────── */

function pad(n: number) {
  return String(n).padStart(2, "0")
}

/** Days only show while there are any; below 24 h the clock switches to
 *  HH:MM:SS, which is what makes the last day read as a last day. */
export function formatCountdown(c: Countdown): string {
  if (c.expired) return "00:00:00"
  if (c.days > 0) return `${c.days}d ${pad(c.hours)}h ${pad(c.minutes)}m`
  return `${pad(c.hours)}:${pad(c.minutes)}:${pad(c.seconds)}`
}

export function SfCountdown({
  endsUnix,
  now,
  t,
  size = "sm",
}: {
  endsUnix: number | null
  now: number
  t: SfStrings
  size?: "sm" | "lg"
}) {
  const c = countdownFrom(endsUnix, now)
  const lg = size === "lg"

  if (!c) {
    return (
      <span
        className={cn(
          "cut cut-edge-slant slant-4 inline-flex items-center gap-[0.4375rem] border border-line-2 bg-panel-2 font-mono font-semibold uppercase leading-none text-txt-muted",
          lg ? "px-[0.75rem] py-[0.5625rem] text-11 tracking-display" : "px-[0.5625rem] py-[0.375rem] text-10 tracking-caps",
        )}
      >
        <Icon name="clock" size={lg ? 14 : 11} />
        {t.endsUnknown}
      </span>
    )
  }

  const tone = c.expired
    ? "border-line-2 bg-panel-2 text-txt-dim"
    : c.urgent
      ? "border-[color-mix(in_srgb,var(--bad)_45%,transparent)] bg-bad-soft text-bad"
      : "border-[color-mix(in_srgb,var(--ok)_40%,transparent)] bg-ok-soft text-ok"

  return (
    <span
      title={t.deadline}
      className={cn(
        "cut cut-edge-slant slant-4 inline-flex items-center gap-[0.4375rem] border font-mono font-bold uppercase leading-none",
        lg ? "px-[0.75rem] py-[0.5625rem] text-13 tracking-display" : "px-[0.5625rem] py-[0.375rem] text-10 tracking-display",
        tone,
      )}
    >
      <Icon
        name="clock"
        size={lg ? 15 : 11}
        className={c.urgent && !c.expired ? "animate-pulse motion-reduce:animate-none" : ""}
      />
      {c.expired ? t.ended : `${t.endsIn} ${formatCountdown(c)}`}
    </span>
  )
}

/* ── review score ─────────────────────────────────────────────────────────── */

export function SfReview({ game, t }: { game: SteamFreeGame; t: SfStrings }) {
  if (game.reviewPercentPositive == null || !game.reviewCount) {
    return <span className={cn(CAPTION, "text-txt-dim")}>{t.noReviews}</span>
  }
  const pct = game.reviewPercentPositive
  const tone = pct >= 70 ? "text-ok" : pct >= 40 ? "text-warn" : "text-bad"
  return (
    <span className={cn(CAPTION, "inline-flex flex-wrap items-center gap-[0.4375rem] font-semibold text-txt-muted")}>
      <Icon name="star" size={12} className={tone} />
      <b className={"font-display text-13 font-extrabold italic leading-none " + tone}>{pct}%</b>
      {game.reviewLabel || t.reviews}
      <span className="text-txt-dim">({game.reviewCount.toLocaleString()})</span>
    </span>
  )
}

/* ── grid card ────────────────────────────────────────────────────────────── */

export function SfCard({
  game,
  now,
  t,
  onOpen,
}: {
  game: SteamFreeGame
  now: number
  t: SfStrings
  onOpen: (game: SteamFreeGame) => void
}) {
  const hasPrice = game.originalPriceCents > 0 && !!game.normalPrice
  return (
    <article
      className={cn(
        "cut-tag cut-tag-edge chamfer-16",
        "group relative flex flex-col border border-line bg-panel",
        "transition-[border-color,transform,background] duration-fast hover:-translate-y-[3px] hover:bg-panel-2",
        "hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--line))]",
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(game)}
        aria-label={game.name}
        className="relative isolate block aspect-[460/215] w-full cursor-pointer border-0 border-b border-line bg-transparent p-0"
      >
        <SteamArt src={game.headerImage || game.capsuleImage} name={game.name} />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,color-mix(in_srgb,var(--panel)_82%,transparent),transparent_48%)]" />
        <span className="absolute left-[0.625rem] top-[0.625rem] z-local-2 inline-flex items-center border border-[color-mix(in_srgb,var(--ok)_40%,transparent)] bg-ok-soft px-[0.5625rem] py-[0.375rem] font-display text-15 font-extrabold italic leading-none text-ok">
          -100%
        </span>
        <span className="absolute right-[0.625rem] top-[0.625rem] z-local-2">
          <SfCountdown endsUnix={game.freeToKeepEnds} now={now} t={t} />
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-[0.6875rem] px-[1rem] pb-[1rem] pt-[0.875rem]">
        <div className="flex items-start justify-between gap-[0.625rem]">
          <h3 className="min-w-0 truncate font-display text-20 font-bold leading-[1.1] text-txt">{game.name}</h3>
          <Badge tone={game.isFreeToKeep ? "ok" : "warn"}>{game.isFreeToKeep ? t.keep : t.weekend}</Badge>
        </div>

        <SfReview game={game} t={t} />

        {hasPrice && (
          <div className="flex flex-wrap items-baseline gap-[0.625rem]">
            <span className="font-display text-28 font-extrabold italic leading-none text-ok">{game.currentPrice}</span>
            <span className="font-mono text-13 leading-none text-txt-dim line-through">{game.normalPrice}</span>
            <span className={cn(CAPTION, "ml-auto text-txt-dim")}>{t.saves}</span>
          </div>
        )}

        <div className="mt-auto flex flex-wrap gap-[0.5rem] border-t border-dashed border-line pt-[0.75rem]">
          <Button variant="pri" size="sm" icon="steam" href={game.storeUrl} className="flex-1">
            {t.claim}
          </Button>
          <Button variant="ghost" size="sm" icon="info" onClick={() => onOpen(game)}>
            {t.details}
          </Button>
        </div>
      </div>
    </article>
  )
}

/* ── detail modal ─────────────────────────────────────────────────────────── */

export function SfModal({
  game,
  detail,
  loading,
  now,
  t,
  onClose,
}: {
  game: SteamFreeGame
  /** The richer `/steamdata/:id` payload — genres and media only live there. */
  detail: SteamGame | null
  loading: boolean
  now: number
  t: SfStrings
  onClose: () => void
}) {
  const [tab, setTab] = React.useState("info")

  React.useEffect(() => {
    setTab("info")
  }, [game.steamID])

  const desc = (game.shortDescription || detail?.shortDescription || "").trim()
  const release = game.releaseDate ? new Date(game.releaseDate).toLocaleDateString() : detail?.releaseDate || "—"
  const genres = detail?.genres ?? []

  // Modal owns the dialog: portal, focus trap, Escape, scroll lock, the named close button.
  return (
    <Modal open onClose={onClose} title={game.name} size="lg" bodyClassName="p-0">
      <div className="relative aspect-[460/172] border-b border-line">
        <SteamArt src={detail?.headerImage || game.headerImage} name={game.name} />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,var(--panel),transparent_55%)]" />
      </div>

      <div className="grid gap-[0.875rem] px-[1.375rem] pt-[1rem]">
        <div className="min-w-0">
          <div className="mt-[0.625rem] flex flex-wrap items-center gap-[0.5rem]">
            <SfCountdown endsUnix={game.freeToKeepEnds} now={now} t={t} size="lg" />
            <Badge tone={game.isFreeToKeep ? "ok" : "warn"}>{game.isFreeToKeep ? t.keep : t.weekend}</Badge>
          </div>
          <p className="mt-[0.625rem] font-mono text-11 leading-[1.5] text-txt-dim">
            {game.isFreeToKeep ? t.keepNote : t.weekendNote}
          </p>
        </div>

        {game.originalPriceCents > 0 && (
          <div className="flex items-center gap-[0.875rem] border border-line bg-panel-2 px-[1.125rem] py-[0.875rem]">
            <span className="font-display text-36 font-extrabold italic leading-none text-ok">{game.currentPrice}</span>
            <div className="flex flex-col gap-[0.25rem]">
              <span className="font-mono text-13 leading-none text-txt-dim line-through">{game.normalPrice}</span>
              <span className={cn(CAPTION, "text-txt-muted")}>{t.saves}</span>
            </div>
            <span className="ml-auto border border-[color-mix(in_srgb,var(--ok)_40%,transparent)] bg-ok-soft px-[0.625rem] py-[0.4375rem] font-display text-18 font-extrabold italic leading-none text-ok">
              -100%
            </span>
          </div>
        )}

        <Seg
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
          value={tab}
          onChange={setTab}
          options={[
            { value: "info", label: t.tabInfo },
            { value: "media", label: t.tabMedia },
          ]}
        />
      </div>

      <div className="grid min-h-[12.5rem] gap-[1rem] px-[1.375rem] pb-[1.375rem] pt-[1rem]">
        {tab === "info" ? (
          <div className="grid gap-[1rem]">
            {desc && <p className="text-pretty text-14 leading-[1.55] text-txt-muted">{desc}</p>}
            <div className="grid grid-cols-2 gap-px border border-line bg-line max-[600px]:grid-cols-1">
              <SteamFact k={t.developer}>{game.developers.join(", ") || "—"}</SteamFact>
              <SteamFact k={t.publisher}>{game.publishers.join(", ") || "—"}</SteamFact>
              <SteamFact k={t.release}>{release}</SteamFact>
              <SteamFact k={t.platforms}>{platformList(game.platforms)}</SteamFact>
            </div>
            <SfReview game={game} t={t} />
            {genres.length > 0 && (
              <div className="grid gap-[0.5rem]">
                <span className={cn(CAPTION, "font-semibold text-txt-dim")}>
                  {t.genres}
                </span>
                <div className="flex flex-wrap gap-[0.375rem]">
                  {genres.map((g) => (
                    <span
                      key={g}
                      className={cn(CAPTION, "border border-line-2 bg-panel-2 px-[0.5rem] py-[0.3125rem] font-semibold text-txt-muted")}
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {detail?.website && (
              <Button variant="ghost" icon="external" href={detail.website}>
                {t.officialSite}
              </Button>
            )}
          </div>
        ) : loading || !detail ? (
          <div className="grid place-items-center py-[3.75rem] text-txt-dim">
            <Icon name="refresh" size={28} className="animate-spin" />
            <span className={cn(CAPTION_11, "mt-3")}>{t.detailLoading}</span>
          </div>
        ) : (
          <SteamGallery media={detail.media} name={detail.name} thumbLabel={t.mediaN} />
        )}

        <div className="mt-[0.25rem] flex flex-wrap gap-[0.625rem] border-t border-line pt-[1rem]">
          <Button variant="pri" icon="steam" href={game.storeUrl} className="flex-1">
            {t.claim}
          </Button>
          <Button variant="ghost" icon="external" href={`https://store.steampowered.com/app/${game.steamID}`}>
            {t.viewSteam}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
