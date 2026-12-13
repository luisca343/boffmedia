import type {
  PasaporteLogroEntity,
  PasaporteProfileEntity,
  PasaporteSeasonEntity,
  PasaporteStandingEntity,
} from "@boffmedia/shared"

/**
 * The API's own shapes, re-exported under short local names. They are ALIASES, never
 * copies: a hand-written duplicate of an API entity drifts silently — typing `completed`
 * as a boolean when the API sends 0/1, say — and by the time the drift shows it is a
 * wrong number on screen. If a field is missing, it is missing from the API and belongs
 * in a migration, not here.
 */
export type {
  PasaporteLadderRungEntity as LadderRung,
  PasaporteLogroEntity as Logro,
  PasaporteSeasonInfoEntity as SeasonInfo,
  PasaporteStandingEntity as Standing,
} from "@boffmedia/shared"

/** The five trainer classes, weakest first. The API's own keys: the web never re-derives them. */
export type ClassKey = "novato" | "entrenador" | "veterano" | "elite" | "maestro"

/** One rung of the class ladder as the profile payload ships it (`min` = completion %). */
export interface ClassRung {
  key: ClassKey
  min: number
}

/**
 * The profile payload. `titleKey` and `classLadder` are additive fields the API grew for this
 * redesign; the generated entity does not carry them until `pnpm generate:shared` runs
 * (task SL1-T05), so they are added here by intersection. The class thresholds live ONLY in the
 * API's `classLadder` — nothing on the web hard-codes them.
 *
 * TODO(SL1-T05): once @boffmedia/shared is regenerated this collapses to
 * `export type { PasaporteProfileEntity as Passport } from "@boffmedia/shared"`.
 */
export type Passport = PasaporteProfileEntity & {
  titleKey: ClassKey
  classLadder: ClassRung[]
}

/**
 * One battle of the season as `GET season/:uuid` ships it (newest first, at most 100).
 * `delta` is the exact LP change (near the 0 floor a win can be less than +20); `lpAfter`
 * the cumulative LP right after it.
 *
 * TODO(SL1-T05/SL2-T07): collapses to `PasaporteSeasonBattleEntity as SeasonBattle` once
 * @boffmedia/shared is regenerated.
 */
export interface SeasonBattle {
  replayId: number
  win: boolean
  opponent: string | null
  createdAt: string | null
  delta: number
  lpAfter: number
}

/**
 * One row of the server-wide season board window (top 8, plus the trainer and a neighbour each
 * side). No uuid: `isTrainer` marks the row of the trainer whose book this is.
 *
 * TODO(SL1-T05/SL2-T07): collapses to `PasaporteRankingRowEntity as RankingRow` once regenerated.
 */
export interface RankingRow {
  position: number
  username: string
  tierKey: PasaporteStandingEntity["tierKey"]
  tier: string
  lp: number
  wins: number
  losses: number
  isTrainer: boolean
}

/**
 * The season payload: the generated entity plus the two fields SL2 added.
 *
 * TODO(SL1-T05/SL2-T07): collapses to `PasaporteSeasonEntity as Season` once regenerated.
 */
export type Season = PasaporteSeasonEntity & {
  battles: SeasonBattle[]
  ranking: RankingRow[]
}

/** The four medal metals. The enum's own type, so it can never fall out of step with it. */
export type LogroTier = PasaporteLogroEntity["tier"]

/** The six ladder rungs, likewise taken from the entity rather than restated. */
export type StandingTier = PasaporteStandingEntity["tierKey"]

// ── Everything below is DERIVED. The API owns none of it. ────────────────────

/** The nine security inks. A chapter picks one; every primitive inside it inherits the pair. */
export type ChapterAccent =
  | "oxblood"
  | "teal"
  | "plum"
  | "olive"
  | "info"
  | "gild"
  | "navy"
  | "rust"
  | "umber"

/** The nine chapters, in binding order. The carné lives inside Identidad (its right leaf). */
export type ChapterKey =
  | "indice"
  | "identidad"
  | "equipo"
  | "medallas"
  | "competiciones"
  | "temporada"
  | "logros"
  | "bitacora"
  | "cronica"

export interface Chapter {
  key: ChapterKey
  /** The printed chapter number: "01" … "09". */
  no: string
  /** Feed it to `chapterVars()` on the chapter's root; the pair cascades from there. */
  accent: ChapterAccent
  /**
   * Literal Tailwind classes for the deep ink. The index rail is mounted OUTSIDE every
   * chapter's root, so `--ps-chapter` is not in scope there and it cannot use
   * `text-ps-chapter-deep` — it needs the class spelled out.
   */
  deep: string
  /** Literal class: the edge tab's fill (deep ink). */
  tab: string
  /** Literal class: the lit segment of the bottom bar (chapter ink). */
  seg: string
}

export interface Rarity {
  label: string
  /** A literal class string — never interpolated. */
  className: string
}

/**
 * A visa stamp. There is no "places visited" table anywhere in the world — a stamp is a
 * real, dated event that put the trainer somewhere, recovered in `_utils/bitacora.ts`.
 */
export interface TravelStamp {
  id: string
  /** Uppercase: it is inked onto the page, not read out of a field. */
  place: string
  /** "GIMNASIO · ROCA" | "VISADO · ENTRADA" | "LIGA · CAMPEÓN" */
  sub: string
  date: string
  kind: "gimnasio" | "viaje" | "liga" | "evento"
  /** The achievement id behind an achievement stamp: the slip links to its ficha. */
  ref?: string
  /** The fare paid for a taxi stamp's first arrival (the slip prints it). */
  fare?: number
  shape: "circle" | "oval" | "rect"
  /** Degrees. Deterministic in `id` — see the note in `_utils/bitacora.ts`. */
  rot: number
  gold?: boolean
}

/** The glyph a milestone is drawn with. The UI owns the SVG; this only names it. */
export type MilestoneIcon = "pin" | "flag" | "crown" | "trophy" | "medal" | "star" | "swords" | "clock"

export interface Milestone {
  id: string
  date: string
  title: string
  desc: string
  icon: MilestoneIcon
  /** An ink NAME, not a colour — the UI maps it through the literal token map. */
  accent: ChapterAccent
  /** A crown moment: a league title, the Frente de Batalla, a platinum logro. */
  big?: boolean
  /** The achievement id behind the entry: it jumps to that ficha. Absent on the arrival. */
  ref?: string
  /** Which chapter holds that ficha. */
  refChapter?: "medallas" | "competiciones" | "logros"
}

/** A movement row on the Identidad spread: five distances and one count. */
export interface MovementRow {
  key: string
  value: number
  unit: "km" | "n"
}
