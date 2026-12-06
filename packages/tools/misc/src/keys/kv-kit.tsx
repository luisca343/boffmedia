"use client"

import * as React from "react"
import { Icon, Seg, Button, Badge, Modal, cn, CAPTION_11, CAPTION } from "@boffmedia/ui"
import type { SteamGame, MediaItem } from "../shared/useFetchSteamData"
import { SteamArt, SteamGallery, SteamFact, platformList } from "../shared/steam-media"
import { useToolT, KEYS_NS } from "../i18n"

/* ── steam art — shared with the sibling steamfree tool ──────────────────── */
export const KvArt = SteamArt

/* ── status chip (disponible | entregada) ─────────────────────────────────── */
export function KvStatus({ given, label }: { given: boolean; label: string }) {
  return (
    <Badge tone={given ? "neutral" : "ok"}>
      <Icon name={given ? "check" : "bookmark"} size={11} />
      {label}
    </Badge>
  )
}

/* ── via chip (source column — free text from the sheet) ──────────────────── */
type ViaMeta = { icon: "trophy" | "gift"; tone: "sorteo" | "manual" | "neutral" }
function viaMeta(source: string): ViaMeta {
  const s = source.trim().toLowerCase()
  if (!s) return { icon: "gift", tone: "neutral" }
  if (s.includes("sorteo") || s.includes("giveaway") || s.includes("raffle"))
    return { icon: "trophy", tone: "sorteo" }
  if (s.includes("manual") || s.includes("entrega") || s.includes("directo"))
    return { icon: "gift", tone: "manual" }
  return { icon: "gift", tone: "neutral" }
}

export function KvVia({ source }: { source: string; sm?: boolean }) {
  if (!source.trim()) return null
  const m = viaMeta(source)
  const tone = m.tone === "sorteo" ? "accent" : m.tone === "manual" ? "info" : "neutral"
  return (
    <Badge tone={tone}>
      <Icon name={m.icon} size={12} className="flex-none" />
      {source}
    </Badge>
  )
}

/* ── grid card ────────────────────────────────────────────────────────────── */
export interface KvItem {
  name: string
  steamID: string
  imageUrl: string
  given: boolean
  source: string
  count: number
}

export function KvCard({
  item,
  cta,
  availableLabel,
  deliveredLabel,
  onOpen,
}: {
  item: KvItem
  cta: string
  availableLabel: string
  deliveredLabel: string
  onOpen: (item: KvItem) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      aria-label={item.name}
      className={cn("cut-tag cut-tag-edge chamfer-16 focus-edge", 
        "group relative flex cursor-pointer flex-col border border-line bg-panel p-0 text-left " +
        "transition-[border-color,transform,background] duration-fast hover:-translate-y-[3px] hover:bg-panel-2 " +
        "hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] " +
        (item.given ? "opacity-[0.72]" : "")
      )}
    >
      <div className="relative isolate aspect-[460/200] border-b border-line">
        <KvArt src={item.imageUrl} name={item.name} />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,color-mix(in_srgb,var(--panel)_80%,transparent),transparent_45%)]" />
        <div className="absolute inset-x-[0.625rem] top-[0.625rem] z-local-2 flex items-start justify-between gap-2">
          <KvStatus given={item.given} label={item.given ? deliveredLabel : availableLabel} />
          <KvVia source={item.source} sm />
        </div>
        {!item.given && item.count > 1 && (
          <span className={cn(CAPTION, "absolute bottom-[0.625rem] right-[0.625rem] z-local-2 inline-flex items-center gap-[0.375rem] border border-line-2 bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] px-[0.5rem] py-[0.3125rem] font-bold text-txt backdrop-blur-[4px]")}>
            <Icon name="layers" size={12} className="text-accent" />
            {item.count}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-[0.625rem] px-[1rem] pb-[1rem] pt-[0.875rem]">
        <span className="min-w-0 truncate font-display text-20 font-bold leading-[1.1] text-txt">{item.name}</span>
        <div className="mt-auto flex items-center gap-[0.625rem] border-t border-dashed border-line pt-[0.75rem]">
          <span className={cn(CAPTION_11, "font-bold text-txt-muted")}>{cta}</span>
          <Icon
            name="arrow"
            size={17}
            className="ml-auto text-txt-muted transition-[color,transform] duration-fast group-hover:translate-x-[4px] group-hover:text-accent-bright"
          />
        </div>
      </div>
    </button>
  )
}

/* ── modal · info section ─────────────────────────────────────────────────── */
export function KvInfo({ game, t }: { game: SteamGame; t: KvModalStrings }) {
  const desc = (game.shortDescription || "").trim()
  return (
    <div className="grid gap-[1rem]">
      {desc && <p className="text-pretty text-14 leading-[1.55] text-txt-muted">{desc}</p>}
      <div className="grid grid-cols-2 gap-px border border-line bg-line max-[600px]:grid-cols-1">
        <SteamFact k={t.developer}>{game.developers?.join(", ") || "—"}</SteamFact>
        <SteamFact k={t.publisher}>{game.publishers?.join(", ") || "—"}</SteamFact>
        <SteamFact k={t.release}>{game.releaseDate || "—"}</SteamFact>
        <SteamFact k={t.platforms}>{platformList(game.platforms)}</SteamFact>
      </div>
      {game.genres?.length > 0 && (
        <div className="grid gap-[0.5rem]">
          <span className={cn(CAPTION, "font-semibold text-txt-dim")}>{t.genres}</span>
          <div className="flex flex-wrap gap-[0.375rem]">
            {game.genres.map((g) => (
              <span key={g} className={cn(CAPTION, "border border-line-2 bg-panel-2 px-[0.5rem] py-[0.3125rem] font-semibold text-txt-muted")}>
                {g}
              </span>
            ))}
          </div>
        </div>
      )}
      {game.website && (
        <Button variant="ghost" icon="external" href={game.website}>
          {t.officialSite}
        </Button>
      )}
    </div>
  )
}

/* ── modal · price section ────────────────────────────────────────────────── */
function isMissing(p?: string) {
  return !p || p === "N/A"
}
function isFreePrice(p?: string) {
  if (!p) return false
  return /^0(?:[.,]0+)?\s*€?$/.test(p.trim())
}

export function KvPrice({ game, t }: { game: SteamGame; t: KvModalStrings }) {
  const free = isFreePrice(game.currentPrice) || isFreePrice(game.normalPrice)
  const hasDiscount = game.discountPercent > 0 && game.normalPrice !== game.currentPrice && !isMissing(game.currentPrice)
  const missing = isMissing(game.currentPrice) && !free
  return (
    <div className="flex flex-col items-start gap-[0.625rem] border border-line bg-panel-2 p-[1.375rem]">
      {hasDiscount && (
        <div className="inline-flex items-center gap-[0.75rem]">
          <span className="border border-[color-mix(in_srgb,var(--ok)_40%,transparent)] bg-ok-soft px-[0.5625rem] py-[0.375rem] font-display text-16 font-extrabold italic leading-none text-ok">
            -{game.discountPercent}%
          </span>
          <span className="font-mono text-15 leading-none text-txt-dim line-through">{game.normalPrice}</span>
        </div>
      )}
      <span className={"font-display text-44 font-extrabold italic leading-[0.9] " + (free ? "text-ok" : "text-accent")}>
        {free ? t.free : missing ? "—" : game.currentPrice}
      </span>
      <span className={cn(CAPTION_11, "font-medium text-txt-muted")}>
        {free ? t.freeNote : missing ? t.priceUnknown : hasDiscount ? t.priceNow : t.priceSteam}
      </span>
    </div>
  )
}

/* ── modal · media gallery (delegates to the shared Steam kit) ────────────── */
export function KvGallery({ media, name }: { media: MediaItem[]; name: string }) {
  const t = useToolT(KEYS_NS)
  return <SteamGallery media={media} name={name} thumbLabel={(n) => t("mediaN", { n })} />
}

/* ── detail modal ─────────────────────────────────────────────────────────── */
export interface KvModalStrings {
  developer: string
  publisher: string
  release: string
  platforms: string
  genres: string
  officialSite: string
  free: string
  freeNote: string
  priceUnknown: string
  priceNow: string
  priceSteam: string
  tabInfo: string
  tabPrice: string
  tabMedia: string
  viewSteam: string
  loading: string
  stock: string
  available: string
  delivered: string
}

export function KeyModal({
  item,
  game,
  loading,
  onClose,
  t,
}: {
  item: KvItem
  game: SteamGame | null
  loading: boolean
  onClose: () => void
  t: KvModalStrings
}) {
  const [tab, setTab] = React.useState("info")
  React.useEffect(() => {
    setTab("info")
  }, [item.steamID])

  const hero = game?.headerImage || item.imageUrl

  // Modal owns the dialog: portal, focus trap, Escape, scroll lock, the named close button.
  return (
    <Modal open onClose={onClose} title={game?.name || item.name} size="lg" bodyClassName="p-0">
      <div className="relative aspect-[460/172] border-b border-line">
        <KvArt src={hero} name={item.name} />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,var(--panel),transparent_55%)]" />
      </div>
      <div className="grid gap-[0.875rem] px-[1.375rem] pt-[1rem]">
        <div className="flex flex-wrap items-center gap-[0.5rem]">
          <KvStatus given={item.given} label={item.given ? t.delivered : t.available} />
          <KvVia source={item.source} sm />
          {!item.given && item.count > 1 && (
            <span className={cn(CAPTION, "inline-flex items-center gap-[0.375rem] border border-line-2 px-[0.5rem] py-[0.3125rem] text-txt-muted")}>
              <Icon name="layers" size={12} className="text-accent" />
              {item.count} {t.stock}
            </span>
          )}
        </div>
        <Seg
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
          value={tab}
          onChange={setTab}
          options={[
            { value: "info", label: t.tabInfo },
            { value: "price", label: t.tabPrice },
            { value: "media", label: t.tabMedia },
          ]}
        />
      </div>
      <div className="grid min-h-[12.5rem] gap-[1rem] px-[1.375rem] pb-[1.375rem] pt-[1rem]">
        {loading || !game ? (
          <div className="grid place-items-center py-[3.75rem] text-txt-dim">
            <Icon name="refresh" size={28} className="animate-spin" />
            <span className={cn(CAPTION_11, "mt-3 text-txt-dim")}>{t.loading}</span>
          </div>
        ) : (
          <>
            {tab === "info" && <KvInfo game={game} t={t} />}
            {tab === "price" && <KvPrice game={game} t={t} />}
            {tab === "media" && <KvGallery media={game.media} name={game.name} />}
          </>
        )}
        <div className="mt-[0.25rem] flex flex-wrap gap-[0.625rem] border-t border-line pt-[1rem]">
          <Button variant="ghost" icon="external" href={`https://store.steampowered.com/app/${item.steamID}`}>
            {t.viewSteam}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
