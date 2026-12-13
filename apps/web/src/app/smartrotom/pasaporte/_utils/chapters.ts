import type { CSSProperties } from "react"
import type { Chapter, ChapterAccent, ChapterKey } from "../_types"

/**
 * The security inks, as the raw `r g b` triplets Tailwind's `rgb(var(--…) / <alpha>)`
 * tokens expect. These are transcribed from the `.ps-app` block in
 * `apps/web/tailwind.config.ts` and must stay identical to it — if an ink is retuned
 * there, retune it here.
 *
 * `gild` is the odd one: the palette has no `-deep` for it, so on paper its pair is
 * `--ps-gild-lo` / `--ps-gild-ink`.
 */
const INK: Record<ChapterAccent, { accent: string; deep: string }> = {
  navy: { accent: "42 60 99", deep: "20 34 59" },
  oxblood: { accent: "156 59 54", deep: "110 39 35" },
  teal: { accent: "47 111 126", deep: "36 75 86" },
  olive: { accent: "106 120 56", deep: "68 75 39" },
  rust: { accent: "160 85 34", deep: "122 63 22" },
  // gild on PAPER is gild-lo / gild-ink (the bright --ps-gild is the desk's foil).
  gild: { accent: "138 106 35", deep: "108 83 27" },
  plum: { accent: "110 74 134", deep: "75 51 91" },
  info: { accent: "43 74 114", deep: "36 63 99" },
  umber: { accent: "112 88 72", deep: "74 57 46" },
}

/**
 * The runtime chapter accent. Tailwind's `ps-chapter` / `ps-chapter-deep` tokens read
 * these two vars, so a page sets them once and every primitive inside it inherits the
 * chapter's ink without knowing which chapter it is in.
 *
 * The triplets come from a literal map, never from an interpolated var or class name:
 * `bg-ps-${accent}` compiles to nothing at all, silently. This inline style is the
 * sanctioned data-driven case.
 */
export function chapterVars(accent: ChapterAccent): CSSProperties {
  const ink = INK[accent]
  return {
    "--ps-chapter": ink.accent,
    "--ps-chapter-deep": ink.deep,
  } as CSSProperties
}

/** The raw triplet, for the rare consumer that needs a colour rather than a token (SVG fills). */
export function chapterInk(accent: ChapterAccent): { accent: string; deep: string } {
  return INK[accent]
}

/**
 * The book's nine chapters, in binding order (the carné is the right leaf of Identidad).
 *
 * `deep`, `tab` and `seg` are spelled-out classes because the edge tabs and the bottom bar
 * live outside every chapter's root: `--ps-chapter` is not in scope there, so they cannot
 * reach for `text-ps-chapter-deep` and need the literal.
 */
export const CHAPTERS: Chapter[] = [
  { key: "indice", no: "01", accent: "navy", deep: "text-ps-navy-deep", tab: "bg-ps-navy-deep", seg: "bg-ps-navy" },
  { key: "identidad", no: "02", accent: "oxblood", deep: "text-ps-oxblood-deep", tab: "bg-ps-oxblood-deep", seg: "bg-ps-oxblood" },
  { key: "equipo", no: "03", accent: "teal", deep: "text-ps-teal-deep", tab: "bg-ps-teal-deep", seg: "bg-ps-teal" },
  { key: "medallas", no: "04", accent: "olive", deep: "text-ps-olive-deep", tab: "bg-ps-olive-deep", seg: "bg-ps-olive" },
  { key: "competiciones", no: "05", accent: "rust", deep: "text-ps-rust-deep", tab: "bg-ps-rust-deep", seg: "bg-ps-rust" },
  { key: "temporada", no: "06", accent: "gild", deep: "text-ps-gild-ink", tab: "bg-ps-gild-ink", seg: "bg-ps-gild-lo" },
  { key: "logros", no: "07", accent: "plum", deep: "text-ps-plum-deep", tab: "bg-ps-plum-deep", seg: "bg-ps-plum" },
  { key: "bitacora", no: "08", accent: "info", deep: "text-ps-info-deep", tab: "bg-ps-info-deep", seg: "bg-ps-info" },
  { key: "cronica", no: "09", accent: "umber", deep: "text-ps-umber-deep", tab: "bg-ps-umber-deep", seg: "bg-ps-umber" },
]

const BY_KEY: Record<ChapterKey, Chapter> = CHAPTERS.reduce(
  (map, chapter) => {
    map[chapter.key] = chapter
    return map
  },
  {} as Record<ChapterKey, Chapter>,
)

export function chapter(key: ChapterKey): Chapter {
  return BY_KEY[key]
}
