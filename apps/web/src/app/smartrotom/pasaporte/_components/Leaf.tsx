"use client"

// PAPER. One leaf of the book: the page frame, the state leaves, and THE switch that decides
// which chapter component fills a leaf. Nothing else in the book knows the leaf kinds.

import { useTranslations } from "next-intl"
import type { ComponentType } from "react"
import type { PasaporteLogroEntity, UserAchievement } from "@boffmedia/shared"
import { cn } from "@/lib/utils"
import type { PassportData } from "../_hooks/queries"
import type { ChapterKey, Milestone, TravelStamp } from "../_types"
import type { ChapterStatus, Leaf as BookLeaf } from "../_utils/book"
import { chapter, chapterVars } from "../_utils/chapters"
import type { BookLayout } from "../_utils/layout"
import type { Circuit } from "../_utils/medals"
import type { JumpTarget, NextStep } from "../_utils/nextSteps"
import type { ReplayData } from "../_utils/replay"
import { BackCover, Cover, CoverSlip } from "./chapters/Cover"
import { Indice, Pasos } from "./chapters/Indice"
import { Identidad } from "./chapters/Identidad"
import { Carne } from "./chapters/Carne"
import { Equipo, FichaMon } from "./chapters/Equipo"
import { Sellos } from "./chapters/Medallas"
import { Ficha } from "./chapters/Ficha"
import { Cifras, Combates, TemporadaSello, Tabla } from "./chapters/Temporada"
import { Destacados, Lista, Resumen } from "./chapters/Logros"
import { Visados } from "./chapters/Bitacora"
import { Cronica } from "./chapters/Cronica"
import { Button, Icon, Skeleton } from "./ui"

// ── What a chapter receives ─────────────────────────────────────────────────

/** The three chapters whose list leaves have a ficha facing them. */
export type FichaChapter = "medallas" | "competiciones" | "logros"

/** What the reader has picked, per chapter. `null` = nothing picked: the chapter defaults. */
export interface BookSelection {
  medallas: string | null
  competiciones: string | null
  logros: string | null
  /** Index into the team. */
  mon: number
  /** A stamp id (`logro:<id>` / `viaje:<stop>`). */
  stamp: string | null
}

/**
 * EVERYTHING a chapter component may read or do, in one object built by `PassportBook`
 * (memoised; it changes when the data or the reader's choices do). Chapters never reach for a
 * query, a store or the router: they read `book.data`, call `book.go/select/replay/retry`.
 *
 * Chapters read their own strings with `useTranslations("pasaporte")`.
 */
export interface BookApi {
  /** The SmartRotom uuid the book is keyed by. */
  uuid: string | null
  /** The trainer has a passport (false = the closed «Sin emitir» cover and nothing else). */
  issued: boolean
  /**
   * Reading someone else's book (read-only): no copy button, no «Próximos pasos», no taxi visas,
   * third-person copy. `issued` is then about THEIR passport — false = «Pasaporte no emitido».
   */
  visitor: boolean
  /** The layout in force: mode, geometry, pageWidth, hideLadder, scale. */
  layout: BookLayout
  /** `layout.mode === "phone"`: one leaf at a time, ficha/mon/stamp open as sheets. */
  phone: boolean
  /** The UV lamp is on (also `data-uv="on"` on the book root, which the `ps-uv-*` classes read). */
  uv: boolean
  /** The seven reads, flattened `{data,isPending,isError,refetch}`. A failed read is NEVER zeros. */
  data: PassportData
  /** What each chapter is right now (`ok | loading | error | offline | empty`). */
  status: Record<ChapterKey, ChapterStatus>
  /** Achievements and logros by id: the two joined reads that describe one ficha. */
  achievements: ReadonlyMap<string, UserAchievement>
  logros: ReadonlyMap<string, PasaporteLogroEntity>
  /** Gym circuits with their badges, in API order. */
  circuits: Circuit[]
  /** Stamps and milestones, oldest first. */
  stamps: TravelStamp[]
  milestones: Milestone[]
  /** Every next step; cap with `slipSteps` (cover) or `leafSteps` (index) from `_utils/nextSteps`. */
  steps: NextStep[]
  selection: BookSelection
  select: {
    /** Pick an item of a Sellos/Lista leaf. On a phone this opens the ficha sheet. */
    ficha: (chapter: FichaChapter, id: string) => void
    /** Pick a team member. On a phone this opens the Pokémon sheet. */
    mon: (index: number) => void
    /** Pick a stamp, or `null` to close its slip. On a phone this opens the stamp sheet. */
    stamp: (id: string | null) => void
  }
  go: {
    /** Turn to the first position of a chapter. */
    chapter: (key: ChapterKey) => void
    /** Turn to the leaf holding achievement `id` in `chapter`, select it (and open the sheet on a phone). */
    ficha: (id: string, chapter: FichaChapter) => void
    /** Follow a `JumpTarget` (a next step's `jump`). */
    jump: (target: JumpTarget) => void
  }
  /** Open the book from the closed cover (turn to the index). */
  open: () => void
  /** Open the replay dialog. `title` is the ficha's name. */
  replay: (replay: ReplayData, title: string) => void
  /** Open the replay dialog on one of the trainer's season battles; the dialog fetches it. */
  replayBattle: (replayId: number, title: string) => void
  /** Refetch every read behind a chapter. */
  retry: (chapter: ChapterKey) => void
}

/** The props every chapter LEAF component receives (one component per leaf kind). */
export interface ChapterProps {
  leaf: BookLeaf
  /** The other leaf of the same spread (the list leaf for a ficha), `null` on a phone / a cover. */
  facing: BookLeaf | null
  /** Which side of the spread this leaf is on. */
  side: "l" | "r"
  book: BookApi
}

/** The ficha page: one detail page for medals, competitions and logros. */
export interface FichaProps {
  /** The achievement id to show, or `null` when the facing leaf holds nothing. */
  id: string | null
  chapter: FichaChapter
  book: BookApi
}

/** The Pokémon ficha (Equipo's facing leaf, and the phone's Pokémon sheet). */
export interface FichaMonProps {
  /** Index into the team. */
  index: number
  book: BookApi
}

// ── Selection helpers (chapters and the sheets share them) ───────────────────

/** Every item id on a leaf, groups flattened. */
export function leafIds(leaf: BookLeaf | null | undefined): string[] {
  if (!leaf) return []
  return leaf.groups ? leaf.groups.flatMap((g) => g.ids) : (leaf.ids ?? [])
}

function earned(book: BookApi, id: string): boolean {
  return !!book.achievements.get(id)?.completed || !!book.logros.get(id)?.completed
}

/**
 * The item a ficha shows for the list leaf `source`: the reader's pick if it is on that leaf,
 * else the most recently earned item on it (list order), else its first item. `null` if the
 * leaf holds nothing.
 */
export function selectedId(book: BookApi, chapterKey: FichaChapter, source: BookLeaf | null | undefined): string | null {
  const ids = leafIds(source)
  if (ids.length === 0) return null
  const picked = book.selection[chapterKey]
  if (picked && ids.includes(picked)) return picked
  const done = ids.filter((id) => earned(book, id))
  return done.length > 0 ? done[done.length - 1] : ids[0]
}

// ── The slots: which component fills which leaf kind ─────────────────────────
//
// ONE switch.
// A slot has the props above — nothing else.

type Slot = ComponentType<ChapterProps>

// The chapters import `selectedId` back from this file, so each slot is a thin wrapper that
// reads its chapter at render time, never at module load: no import cycle can hit a TDZ.
const CoverView: Slot = (p) => <Cover {...p} />
const BackCoverView: Slot = () => <BackCover />
/** The slip beside the closed cover («Próximos pasos» / error / loading / no passport). */
export const CoverSlipView: ComponentType<{ book: BookApi }> = (p) => <CoverSlip {...p} />

const IndiceView: Slot = (p) => <Indice {...p} />
const PasosView: Slot = (p) => <Pasos {...p} />
const IdentidadView: Slot = (p) => <Identidad {...p} />
const CarneView: Slot = (p) => <Carne {...p} />
const EquipoView: Slot = (p) => <Equipo {...p} />
export const FichaMonView: ComponentType<FichaMonProps> = (p) => <FichaMon {...p} />
/** Serves Medallas AND Competiciones. */
const SellosView: Slot = (p) => <Sellos {...p} />
export const FichaView: ComponentType<FichaProps> = (p) => <Ficha {...p} />
const TemporadaSelloView: Slot = (p) => <TemporadaSello {...p} />
const CifrasView: Slot = (p) => <Cifras {...p} />
const CombatesView: Slot = (p) => <Combates {...p} />
const TablaView: Slot = (p) => <Tabla {...p} />
const ResumenView: Slot = (p) => <Resumen {...p} />
const DestacadosView: Slot = (p) => <Destacados {...p} />
/** The Índice's right leaf for a visitor (their next steps are not a stranger's business). */
const DestacadosVisitaView: Slot = (p) => <Destacados {...p} visitor />
const ListaView: Slot = (p) => <Lista {...p} />
const VisadosView: Slot = (p) => <Visados {...p} />
const CronicaView: Slot = (p) => <Cronica {...p} />

// ── State leaves ─────────────────────────────────────────────────────────────

const EMPTY_COPY = {
  equipo: { title: "states.empty.equipo.title", body: "states.empty.equipo.body" },
  noSeason: { title: "states.empty.noSeason.title", body: "states.empty.noSeason.body" },
  firstBattle: { title: "states.empty.firstBattle.title", body: "states.empty.firstBattle.body" },
  bitacora: { title: "states.empty.bitacora.title", body: "states.empty.bitacora.body" },
  bitacoraVisitor: { title: "states.empty.bitacora.title", body: "bitacora.emptyVisitor" },
  cronica: { title: "states.empty.cronica.title", body: "states.empty.cronica.body" },
  fallback: { title: "states.empty.fallback.title", body: "states.empty.fallback.body" },
} as const

/**
 * A chapter that cannot show data, told in words: a failed read (with retry), a game server
 * that does not answer (with retry), or a chapter that is genuinely empty. Never a zeroed list.
 */
export function StateLeaf({
  chapter: chapterKey,
  status,
  book,
}: {
  chapter: ChapterKey
  status: "error" | "offline" | "empty" | "sealed"
  book: BookApi
}) {
  const t = useTranslations("pasaporte")

  let icon: "alert" | "off" | "book" | "lock" = "book"
  let title: string
  let body: string
  if (status === "sealed") {
    icon = "lock"
    title = t("bitacora.sealed.title")
    body = t("bitacora.sealed.body")
  } else if (status === "error") {
    icon = "alert"
    title = t("states.error.title")
    body = t("states.error.body")
  } else if (status === "offline") {
    icon = "off"
    title = t("states.offline.title")
    body = t("states.offline.body")
  } else {
    const copy =
      chapterKey === "equipo"
        ? EMPTY_COPY.equipo
        : chapterKey === "temporada"
          ? book.data.season.data?.season
            ? EMPTY_COPY.firstBattle
            : EMPTY_COPY.noSeason
          : chapterKey === "bitacora"
            ? book.visitor
              ? EMPTY_COPY.bitacoraVisitor
              : EMPTY_COPY.bitacora
            : chapterKey === "cronica"
              ? EMPTY_COPY.cronica
              : EMPTY_COPY.fallback
    title = t(copy.title)
    // A visitor's empty team is told in the third person (RF-42).
    body = chapterKey === "equipo" && book.visitor ? t("equipo.noTeamVisitor") : t(copy.body)
  }

  return (
    <div role={status === "empty" || status === "sealed" ? undefined : "alert"} className="m-auto grid max-w-[24rem] justify-items-center gap-2 text-center">
      <Icon name={icon} className="h-8 w-8 text-ps-chapter-deep opacity-85 group-data-[mode=compact]/book:h-6 group-data-[mode=compact]/book:w-6" />
      <h2 className="font-ps-ceremony text-[1.5rem] leading-[1.1] text-ps-ink">{title}</h2>
      <p className="text-[0.8125rem] leading-snug text-ps-ink-soft">{body}</p>
      {status !== "empty" && status !== "sealed" && (
        <Button variant="line" size="md" className="mt-2" onClick={() => book.retry(chapterKey)}>
          {t("states.retry")}
        </Button>
      )}
    </div>
  )
}

/** The leaf of a chapter that is still loading: skeleton rows, never zeros. */
export function SkeletonLeaf() {
  const t = useTranslations("pasaporte")
  return (
    <div role="status" aria-busy="true" className="grid gap-3">
      <Skeleton className="h-8 w-3/5" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-3/5" />
      <p className="mt-1 text-[0.8125rem] text-ps-ink-soft">{t("states.loading")}</p>
    </div>
  )
}

/**
 * A page with nothing on it. The blank verso of a pair prints «Página en blanco · GOB·TERAS»;
 * the page facing a state leaf (error, offline, empty) is `mute`: plain paper, no notice, so the
 * state is the only thing the spread says.
 */
export function BlankLeaf({ mute = false }: { mute?: boolean }) {
  const t = useTranslations("pasaporte")
  if (mute) return null
  return (
    // unslop-anything-ignore tracked-caps-label
    <p className="m-auto text-center font-ps-mono text-[0.6875rem] uppercase leading-relaxed tracking-[.2em] text-ps-ink-faint">
      {t("states.blank")}
      <br />
      GOB·TERAS
    </p>
  )
}

// ── The frame ────────────────────────────────────────────────────────────────

/** Page padding per layout, as literals (`--pp` of the design). */
const PAD =
  "p-[28px_34px_40px] group-data-[mode=narrow]/book:p-[22px_24px_36px] group-data-[mode=compact]/book:p-[13px_18px_22px] " +
  "group-data-[mode=compact]/book:text-[12px] " +
  "group-data-[pw=362]/book:p-[20px_20px_34px] group-data-[pw=336]/book:p-[20px_20px_34px] " +
  "group-data-[pw=320]/book:p-[18px_16px_34px] group-data-[pw=296]/book:p-[18px_14px_34px]"

const FOLIO_SIDE = {
  l: "left-[34px] group-data-[mode=narrow]/book:left-[24px] group-data-[mode=compact]/book:left-[18px]",
  r: "right-[34px] group-data-[mode=narrow]/book:right-[24px] group-data-[mode=compact]/book:right-[18px] group-data-[mode=phone]/book:right-auto group-data-[mode=phone]/book:left-5",
} as const

const RADIUS = { l: "rounded-l-[3px]", r: "rounded-r-[3px]", solo: "rounded-[3px]" } as const
const GUTTER = { l: "ps-gutter-l", r: "ps-gutter-r", solo: "" } as const

function Folio({ chapterKey, side }: { chapterKey: ChapterKey; side: "l" | "r" }) {
  const t = useTranslations("pasaporte")
  const c = chapter(chapterKey)
  return (
    <p
      className={cn(
        "ps-num pointer-events-none absolute bottom-3.5 z-[1] font-ps-mono text-[0.6875rem] tracking-[.1em] text-ps-ink-faint",
        "group-data-[mode=compact]/book:bottom-2",
        FOLIO_SIDE[side],
      )}
    >
      {t("folio", { n: c.no, chapter: t(`chapters.${chapterKey}`) })}
    </p>
  )
}

function Body({ leaf, facing, side, book }: ChapterProps) {
  switch (leaf.kind) {
    case "cover":
      return <CoverView leaf={leaf} facing={facing} side={side} book={book} />
    case "back":
      return <BackCoverView leaf={leaf} facing={facing} side={side} book={book} />
    case "indice":
      return <IndiceView leaf={leaf} facing={facing} side={side} book={book} />
    case "destacadosVisita":
      return <DestacadosVisitaView leaf={leaf} facing={facing} side={side} book={book} />
    case "pasos":
      return <PasosView leaf={leaf} facing={facing} side={side} book={book} />
    case "identidad":
      return <IdentidadView leaf={leaf} facing={facing} side={side} book={book} />
    case "carne":
      return <CarneView leaf={leaf} facing={facing} side={side} book={book} />
    case "equipo":
      return <EquipoView leaf={leaf} facing={facing} side={side} book={book} />
    case "fichaMon":
      return <FichaMonView index={book.selection.mon} book={book} />
    case "sellos":
      return <SellosView leaf={leaf} facing={facing} side={side} book={book} />
    case "ficha": {
      const key = leaf.chapter as FichaChapter
      return <FichaView id={selectedId(book, key, facing)} chapter={key} book={book} />
    }
    case "temporadaSello":
      return <TemporadaSelloView leaf={leaf} facing={facing} side={side} book={book} />
    case "cifras":
      return <CifrasView leaf={leaf} facing={facing} side={side} book={book} />
    case "combates":
      return <CombatesView leaf={leaf} facing={facing} side={side} book={book} />
    case "tabla":
      return <TablaView leaf={leaf} facing={facing} side={side} book={book} />
    case "resumen":
      return <ResumenView leaf={leaf} facing={facing} side={side} book={book} />
    case "destacados":
      return <DestacadosView leaf={leaf} facing={facing} side={side} book={book} />
    case "lista":
      return <ListaView leaf={leaf} facing={facing} side={side} book={book} />
    case "visados":
      return <VisadosView leaf={leaf} facing={facing} side={side} book={book} />
    case "cronica":
      return <CronicaView leaf={leaf} facing={facing} side={side} book={book} />
    case "estado":
      return <StateLeaf chapter={leaf.chapter as ChapterKey} status={leaf.status ?? "error"} book={book} />
    case "carga":
      return <SkeletonLeaf />
    case "vacia":
      return <BlankLeaf mute={leaf.mute} />
  }
}

/**
 * One leaf of the book. A cover/back leaf is a hard board the chapter paints itself; every
 * other leaf gets the page frame: paper stock (+ the UV lilac), the gutter shade on the spine
 * side, the chapter's ink pair on its root (so every primitive inside inherits it), the
 * padding of the layout and the folio «NN · Capítulo».
 *
 * Sized by the book root's `--ps-pw` / `--ps-ph`, so a leaf never measures itself. The page
 * thickness (a stack of hard shadow steps) belongs to the wrapper `BookSpread` puts around it.
 */
export function Leaf({
  leaf,
  facing,
  side,
  book,
  className,
}: {
  leaf: BookLeaf
  facing: BookLeaf | null
  /** `solo` = alone on its desk (a cover, or one leaf of a phone book). */
  side: "l" | "r" | "solo"
  book: BookApi
  className?: string
}) {
  const hard = leaf.kind === "cover" || leaf.kind === "back"
  const chapterKey = leaf.chapter === "cover" || leaf.chapter === "back" ? null : leaf.chapter
  const bodySide = side === "solo" ? "r" : side

  if (hard) {
    return (
      <section
        data-leaf={leaf.kind}
        className={cn("relative h-[var(--ps-ph)] w-[var(--ps-pw)] shrink-0 overflow-hidden", RADIUS[side], className)}
      >
        <Body leaf={leaf} facing={facing} side={bodySide} book={book} />
      </section>
    )
  }

  const accent = chapterKey ? chapter(chapterKey).accent : "navy"
  return (
    <section
      data-leaf={leaf.kind}
      style={chapterVars(accent)}
      className={cn(
        "ps-paper-surface ps-uv-paper ps-uv-mark relative flex h-[var(--ps-ph)] w-[var(--ps-pw)] shrink-0 flex-col overflow-hidden text-ps-ink",
        RADIUS[side],
        GUTTER[side],
        className,
      )}
    >
      <div className={cn("relative z-[1] flex min-h-0 flex-1 flex-col", PAD)}>
        <Body leaf={leaf} facing={facing} side={bodySide} book={book} />
      </div>
      {chapterKey && <Folio chapterKey={chapterKey} side={bodySide} />}
    </section>
  )
}
