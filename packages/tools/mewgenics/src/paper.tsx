"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui"
import { useToolT, MEWGENICS_NS } from "./i18n"
import { MewCat, MewPartArt, mewPartClip, mewStoryCatAppearance } from "./cat"
import { mewArtSrc, mewTokenSrc } from "./mew-art"
import { select } from "./mew-store"
import { mewClassColor, mewMonogram, mewStatusColor, type MewRec } from "./mew-util"
import { mewBadges, mewCollarColor, mewCollarGlyph, mewMana, mewName, mewPlain, mewSpotColor, type MewBadge } from "./record-face"

// The board's own pieces («papel y tinta»): ink glyphs, record art, icon tiles,
// paper cards and collar tags. Class names are the board's with an `mp-` prefix.

/** One of the game's font icons, cut out of ink: it takes the text colour. */
export function MewGlyph({ name, inline, className }: { name: string; inline?: boolean; className?: string }) {
  const src = mewTokenSrc(name)
  if (!src) return null
  const mask = `url("${src}")`
  return <i aria-hidden className={cn("mp-gl", inline && "mp-gl-in", className)} style={{ WebkitMaskImage: mask, maskImage: mask }} />
}

/** A record's art url plus the tint its line glyph takes, if any. */
export function useMewArt(cat: string, rec: MewRec, given?: string | null) {
  const [err, setErr] = React.useState(false)
  // Reset when the art changes: this is reused across records as the grid
  // re-renders, and a sticky `err` would blank a perfectly good image.
  React.useEffect(() => setErr(false), [given, rec.id])
  // Classes and statuses ship ONE flat white glyph each (or one per kind), so
  // the roster reads as a wall of identical marks. Both carry a real colour in
  // the game data, and the glyphs are single-colour line art, so a CSS mask
  // repaints them without touching art that is genuinely multi-coloured.
  const tint = React.useMemo(() => {
    if (cat === "classes") return mewClassColor(typeof rec.palette === "number" ? rec.palette : undefined)?.readable ?? null
    if (cat === "statuses") return mewStatusColor(rec)
    return null
  }, [cat, rec])
  const art = React.useMemo(() => {
    // `err` first, or a tile GIVEN its art keeps handing back the broken url.
    if (err) return null
    if (given) return given
    // A set shows its first member's art.
    const member = cat === "sets" && rec.id
      ? (setId: string): string | null => {
          const first = select.set(setId).members?.[0]
          const item = first ? select.get("items", first.id) : null
          return item ? mewArtSrc("items", item) : null
        }
      : undefined
    return mewArtSrc(cat, rec, member)
  }, [err, given, cat, rec])
  return { art, tint, onError: () => setErr(true) }
}

/**
 * A whole cat, composited only once it scrolls near: 210 of them up front is
 * ~2500 SVG draws and a per-pixel palette pass each, which locks the tab.
 */
export function MewLazyCat({ rec, size }: { rec: MewRec; size: number }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = React.useState(false)
  React.useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setSeen(true) }, { rootMargin: "200px" })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  const look = React.useMemo(() => mewStoryCatAppearance(rec as Record<string, unknown>), [rec])
  return <span ref={ref} className="mp-art mp-lazycat">{seen && <MewCat parts={look.parts} palette={look.palette} size={size} background="transparent" tightFit bare />}</span>
}

/** Record art filling its frame; two inked letters when the game ships none. */
export function MewArt({ cat, rec }: { cat: string; rec: MewRec }) {
  const { art, tint, onError } = useMewArt(cat, rec)
  // A mutation is a cat part: its number is the frame that draws it.
  const clip = cat === "mutations" ? mewPartClip(rec.body_part) : undefined
  const frame = Number(rec.num)
  const [blank, setBlank] = React.useState(false)
  React.useEffect(() => setBlank(false), [clip, frame])
  if (cat === "story_cats") return <MewLazyCat rec={rec} size={64} />
  if (clip && frame > 0 && !blank) return <MewPartArt clip={clip} frame={frame} onMissing={() => setBlank(true)} />
  if (!art) return <span className="mp-monog" aria-hidden>{mewMonogram(rec.name, rec.id)}</span>
  if (tint) {
    const mask = `url("${art}")`
    return <span aria-hidden className="mp-art mp-art-ink" style={{ backgroundColor: tint, WebkitMaskImage: mask, maskImage: mask }} />
  }
  return <img src={art} alt="" loading="lazy" onError={onError} className="mp-art" />
}

/** Class enamel: the collar's round tag. */
export function MewCollarDot({ id }: { id: string }) {
  return (
    <span className="mp-cdot" style={{ backgroundColor: mewCollarColor(id) }}>
      <MewGlyph name={mewCollarGlyph(id)} />
    </span>
  )
}

export function MewBadges({ list, tag }: { list: MewBadge[]; tag?: boolean }) {
  return (
    <>
      {list.map((b) => (
        <span
          key={b.label}
          className={tag ? cn("mp-tag", b.color && "mp-c") : cn("mp-bdg", b.kind && `mp-${b.kind}`)}
          style={b.color ? { backgroundColor: b.color } : undefined}
        >
          {b.glyph && <MewGlyph name={b.glyph} />}
          {b.label}
        </span>
      ))}
    </>
  )
}

interface FaceProps {
  cat: string
  rec: MewRec
  active?: boolean
  favorite?: boolean
  onOpen: () => void
}

/** Icon tile: art in a paper well, name under it, a note card on hover. */
export function MewIconTile({ cat, rec, active, favorite, onOpen, note }: FaceProps & { note?: string }) {
  const t = useToolT(MEWGENICS_NS)
  const name = mewName(t, cat, rec)
  const mana = mewMana(cat, rec)
  const corner = mewSpotColor(cat, rec)
  const text = mewPlain(t, rec, 150)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={name}
      aria-current={active || undefined}
      data-cxid={rec.id}
      className={cn("mp-tile", active && "mp-on", favorite && "mp-fav")}
    >
      <span className={cn("mp-well", (cat === "characters" || cat === "furniture") && "mp-bleed")}>
        <MewArt cat={cat} rec={rec} />
        {corner && <i className="mp-cc" style={{ backgroundColor: corner }} aria-hidden />}
        {mana != null && <span className="mp-manab">{mana}</span>}
        {note && <span className="mp-note">{note}</span>}
      </span>
      <span className="mp-tname">{name}</span>
      <span className="mp-hc" aria-hidden>
        <b>{name}</b>
        <i>{mewBadges(t, cat, rec).map((b) => b.label).join(" · ")}</i>
        {text && <span>{text}</span>}
      </span>
    </button>
  )
}

/** Paper card: the list's default face. */
export function MewPaperCard({ cat, rec, active, favorite, onOpen }: FaceProps) {
  const t = useToolT(MEWGENICS_NS)
  const mana = mewMana(cat, rec)
  const text = mewPlain(t, rec)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active || undefined}
      data-cxid={rec.id}
      className={cn("mp-pcard", active && "mp-on", favorite && "mp-fav")}
    >
      <span className="mp-chd">
        <span className={cn("mp-well", (cat === "characters" || cat === "furniture") && "mp-bleed")}>
          <MewArt cat={cat} rec={rec} />
        </span>
        <span className="mp-ct">
          <b className="mp-cn">{mewName(t, cat, rec)}</b>
          <span className="mp-bdgs"><MewBadges list={mewBadges(t, cat, rec)} /></span>
        </span>
        {mana != null && <span className="mp-gem">{mana}</span>}
      </span>
      {text && <span className="mp-cx">{text}</span>}
    </button>
  )
}

/** Small framed art, used in table rows and on the home signs. */
export function MewMini({ cat, rec }: { cat: string; rec: MewRec }) {
  return <span className="mp-mini"><MewArt cat={cat} rec={rec} /></span>
}

/** Section heading: drawn title, handwritten count, optional link on the right. */
export function MewHeading({ title, note, action, level = 2 }: { title: React.ReactNode; note?: React.ReactNode; action?: React.ReactNode; level?: 2 | 3 }) {
  const Tag = level === 2 ? "h2" : "h3"
  return (
    <div className="mp-sech">
      <Tag>{title}</Tag>
      {note != null && note !== "" && <span className="mp-n">{note}</span>}
      {action}
    </div>
  )
}
