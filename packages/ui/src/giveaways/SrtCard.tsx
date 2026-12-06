import * as React from "react"
import { cn } from "../cn"
import { Avatar, Badge, Button, CAPTION, CAPTION_11, Icon } from "../primitives"
import { Countdown } from "../primitives/countdown"
import { useGiveawaysT } from "./i18n"
import { SrtPrizeTag, SrtSourceTag, SrtStatusChip } from "./SrtAtoms"
import { srtHue, srtNum, srtPrizeMeta, srtStatus, type Sorteo } from "./giveaways-util"

// The giveaway card (grid + list skins) and the featured banner. Prefix srt- in
// sorteos.css. The rail + glyph tint with the game hue when the sorteo is linked
// to one. [deferred] the <image-slot> prize art shows the tinted glyph until an
// image-upload flow exists.

export function SrtCard({ sorteo, layout, entered, onOpen, now }: { sorteo: Sorteo; layout?: "grid" | "list"; entered?: boolean; onOpen?: (href: string) => void; /** Clock the status is read against; defaults to the library clock. */ now?: Date }) {
  const t = useGiveawaysT()
  const status = srtStatus(sorteo, now)
  const hue = srtHue(sorteo)
  const pm = srtPrizeMeta(sorteo.prize.type)
  const row = layout === "list"
  const capPct = sorteo.cap ? Math.min(100, (sorteo.entrants / sorteo.cap) * 100) : 0
  const open = () => onOpen && onOpen("/sorteos?g=" + sorteo.slug)
  return (
    <button
      type="button"
      onClick={open}
      aria-label={sorteo.title}
      style={{ "--ghue": hue } as React.CSSProperties}
      className={cn(
        "group relative flex cursor-pointer flex-col border border-solid border-line border-l-4 border-l-[color:var(--ghue)] bg-panel text-left transition-[border-color,background,transform] duration-fast ease-std cut-tag cut-tag-edge chamfer-16 focus-edge",
        "hover:-translate-y-[3px] hover:border-[color-mix(in_srgb,var(--ghue)_45%,var(--line))] hover:bg-panel-2 hover:border-l-[color:var(--ghue)]",
        row && "sm:flex-row sm:items-stretch",
        status.key === "ended" && "opacity-[0.82]", // art direction, not a disabled state
        status.key === "announced" && "border-l-accent",
      )}
    >
      <div className={cn("relative flex items-center gap-[0.875rem] overflow-hidden border-b border-solid border-line px-[1.125rem] py-[0.9375rem]", row && "sm:w-[13.125rem] sm:flex-none sm:flex-col sm:items-start sm:justify-center sm:gap-2.5 sm:border-b-0 sm:border-r")}>
        <div aria-hidden className="absolute inset-0 pointer-events-none [background:radial-gradient(120%_140%_at_100%_0,color-mix(in_srgb,var(--ghue)_14%,transparent),transparent_60%)]" />
        <span className="grid h-[2.875rem] w-[2.875rem] flex-none place-items-center border border-solid border-accent-line bg-accent-soft text-accent cut-seal cut-seal-edge seal-8 [--cut-line:var(--accent-line)]">
          <Icon name={pm.icon} size={22} />
        </span>
        <div className="relative z-local-1 min-w-0 flex-1">
          <span className="block truncate font-display text-16/[1.1] font-bold uppercase not-italic tracking-text">{sorteo.prize.name}</span>
          <span className={cn(CAPTION, "mt-1.5 flex items-center gap-2 text-txt-muted")}>
            <Icon name="user" size={11} />
            {sorteo.prize.winners} {t("winner", { count: sorteo.prize.winners })}
          </span>
        </div>
        <div className={cn("relative z-local-1 ml-auto flex-none text-right", row && "sm:ml-0 sm:text-left")}>
          <b className="font-display text-22/none font-extrabold italic text-txt">{srtNum(sorteo.prize.value)}€</b>
          <small className={cn(CAPTION, "mt-[3px] block text-txt-muted")}>{t("value")}</small>
        </div>
      </div>

      <div className={cn("flex flex-1 flex-col px-[1.125rem] pb-4 pt-[0.9375rem]", row && "sm:px-5 sm:py-4")}>
        <div className="mb-[0.6875rem] flex items-center gap-2.5">
          <SrtStatusChip status={status} />
          <span className="ml-auto">
            <SrtSourceTag source={sorteo.source} />
          </span>
        </div>
        <h3 className="text-22/[1.05]">{sorteo.title}</h3>
        <p className={cn("mt-[0.4375rem] text-13/[1.5] text-txt-muted text-pretty", row ? "line-clamp-1" : "line-clamp-2")}>{sorteo.description}</p>

        {status.key === "active" && sorteo.cap && (
          <div className="mt-3">
            <div className="h-[0.3125rem] overflow-hidden border border-solid border-line bg-panel-2">
              <span className="block h-full bg-[color:var(--ghue)] opacity-[0.85] transition-[width] duration-med ease-std" style={{ width: capPct + "%" }} />
            </div>
          </div>
        )}

        <div className="mt-[0.875rem] flex flex-wrap items-center gap-[0.875rem] border-t border-dashed border-line pt-3">
          {status.key === "announced" && sorteo.winner ? (
            <span className={cn(CAPTION_11, "inline-flex items-center gap-2 text-accent")}>
              <Icon name="trophy" size={14} />
              <Avatar accent className="h-[1.375rem] w-[1.375rem] text-10">{sorteo.winner.avatar}</Avatar>
              {sorteo.winner.name}
            </span>
          ) : status.key === "upcoming" ? (
            <span className={cn(CAPTION_11, "inline-flex items-center gap-1.5 text-txt-muted")}>
              <Icon name="clock" size={13} className="text-txt-dim" />
              {t("opensIn")} <Countdown date={sorteo.startDate} compact ns="common.giveaways.countdown" />
            </span>
          ) : status.key === "active" ? (
            <span className={cn(CAPTION_11, "inline-flex items-center gap-1.5 text-txt-muted")}>
              <Icon name="clock" size={13} className="text-txt-dim" />
              {t("closesIn")} <Countdown date={sorteo.endDate} compact ns="common.giveaways.countdown" />
            </span>
          ) : (
            <span className={cn(CAPTION_11, "inline-flex items-center gap-1.5 text-txt-muted")}>
              <Icon name="clock" size={13} className="text-txt-dim" />
              {t("drawingNow")}
            </span>
          )}
          {entered && status.key === "active" ? (
            <Badge tone="ok" className="ml-auto">
              <Icon name="check" size={12} />
              {t("youAreIn")}
            </Badge>
          ) : (
            <span className={cn(CAPTION_11, "ml-auto inline-flex items-center gap-1.5 text-txt-muted")}>
              <Icon name="users" size={13} className="text-txt-dim" />
              {srtNum(sorteo.entrants)}
            </span>
          )}
        </div>
      </div>
      <span className="absolute bottom-[0.875rem] right-4 text-txt-dim transition-[color,transform] duration-fast ease-std group-hover:translate-x-1 group-hover:text-accent-bright">
        <Icon name="arrow" size={18} />
      </span>
    </button>
  )
}

export function SrtFeatured({ sorteo, entered, onOpen, now }: { sorteo: Sorteo; entered?: boolean; onOpen?: (href: string) => void; /** Clock the status is read against; defaults to the library clock. */ now?: Date }) {
  const t = useGiveawaysT()
  const status = srtStatus(sorteo, now)
  const pm = srtPrizeMeta(sorteo.prize.type)
  const open = () => onOpen && onOpen("/sorteos?g=" + sorteo.slug)
  const cta = status.key === "active" ? (entered ? t("youreInDotView") : t("participateNow")) : status.key === "announced" ? t("viewWinner") : status.key === "upcoming" ? t("viewDetails") : t("viewGiveaway")
  return (
    <div className="relative mb-[1.875rem] grid min-h-[21.25rem] grid-cols-1 border border-solid border-line border-t-[3px] border-t-accent bg-base-2 cut-corner cut-corner-edge corner-16 md:grid-cols-[1.15fr_0.85fr]">
      <div className="relative min-h-[13.75rem] border-b border-solid border-line md:border-b-0 md:border-r">
        <div aria-hidden className="absolute inset-0 z-local-0 bg-base" />
        <div aria-hidden className="pointer-events-none absolute inset-0 z-local-1 [background:linear-gradient(105deg,transparent_40%,color-mix(in_srgb,var(--panel)_70%,transparent)_82%,var(--panel)_100%),radial-gradient(120%_120%_at_20%_20%,color-mix(in_srgb,var(--accent)_22%,transparent),transparent_55%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 z-local-1 scanlines-soft" />
        <Icon name={pm.icon} size={230} className="pointer-events-none absolute -bottom-[1.875rem] -left-6 z-local-1 text-accent opacity-[0.16]" />
        <div className="absolute left-[1.375rem] top-5 z-local-2 flex flex-col gap-0.5">
          <small className={cn(CAPTION, "text-accent")}>{t("prizeValue")}</small>
          <b className="font-display text-44/[0.9] font-extrabold italic text-txt [text-shadow:0_2px_20px_rgba(0,0,0,0.5)]">{srtNum(sorteo.prize.value)} €</b>
        </div>
      </div>
      <div className="relative z-local-2 flex flex-col px-[1.875rem] pb-6 pt-[1.625rem]">
        <div className="mb-[0.875rem] flex flex-wrap items-center gap-3">
          <span className={cn(CAPTION, "text-accent")}>{t("featuredGiveaway")}</span>
          <SrtStatusChip status={status} />
        </div>
        <h2 className="text-[clamp(1.875rem,3.4vw,2.875rem)]/[0.96]">{sorteo.title}</h2>
        <p className="mt-3 line-clamp-3 max-w-[52ch] text-15/[1.55] text-txt-muted text-pretty">{sorteo.description}</p>
        <div className="mt-auto flex flex-wrap items-center gap-4 pt-[1.125rem]">
          <SrtPrizeTag type={sorteo.prize.type} winners={sorteo.prize.winners} />
          <span className={cn(CAPTION_11, "inline-flex items-center gap-2 whitespace-nowrap text-txt-muted")}>
            <Icon name="users" size={14} className="text-accent" />
            <b className="text-txt">{srtNum(sorteo.entrants)}</b> {t("participants")}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Button variant="pri" iconRight="arrow" onClick={open}>
            {cta}
          </Button>
          {status.key === "active" && !entered && (
            <Countdown
              date={sorteo.endDate}
              ns="common.giveaways.countdown"
              className="border border-solid border-line bg-panel px-[0.875rem] py-2.5"
            />
          )}
        </div>
      </div>
    </div>
  )
}
