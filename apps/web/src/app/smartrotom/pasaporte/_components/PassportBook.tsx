"use client"

// The book: state and wiring, nothing else. The paper is `BookSpread`, the chrome `BookBar`,
// the dialogs `BookOverlays`, the page frame and the leaf switch `Leaf`, the chapters
// `chapters/*`.
//
//   reads (usePassportData) → derived lists → BookView → buildSpreads → positions
//
// There is no flip-book library: a turn is a state change plus a 620 ms CSS layer. The book
// never restores a remembered page — it always opens on the cover.

import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { isNotIssued, usePasaporteUuid, usePassportData } from "../_hooks/queries"
import { useBookLayout } from "../_hooks/useBookLayout"
import { useReducedMotion } from "../_stores/usePassportStore"
import type { ChapterKey } from "../_types"
import {
  buildSpreads,
  chapterStatus,
  firstPositionOf,
  positionsOf,
  positionWithItem,
  readout,
  type BookView,
  type SpreadKey,
} from "../_utils/book"
import { CHAPTERS } from "../_utils/chapters"
import { stampsFromHistory } from "../_utils/bitacora"
import { milestonesFromHistory } from "../_utils/cronica"
import { keyAction, nextRotomBuffer } from "../_utils/keys"
import { circuitsOf, isEarned, isFrente, isLiga } from "../_utils/medals"
import { nextSteps, type JumpTarget } from "../_utils/nextSteps"
import type { ReplayData } from "../_utils/replay"
import { BookBar } from "./BookBar"
import { BookOverlays, type PanelKind } from "./BookOverlays"
import { BookSpread } from "./BookSpread"
import { Icon } from "./ui"
import { type BookApi, type BookSelection, type FichaChapter } from "./Leaf"
import { ReplayModal } from "./ReplayModal"

const TURN_MS = 620

/** Height of the «read-only» bar a visitor sees above the book, in px (the layout subtracts it). */
const VISITOR_BAR = 36

const FICHA_CHAPTERS: readonly string[] = ["medallas", "competiciones", "logros"]

const EMPTY_SELECTION: BookSelection = { medallas: null, competiciones: null, logros: null, mon: 0, stamp: null }

/**
 * `subjectUuid` is set by the visitor route (`/smartrotom/pasaporte/<uuid>`). When it is somebody
 * else's, the book is read-only; when it is the signed-in trainer's own, the page goes to
 * `/smartrotom/pasaporte` (the owner's book).
 */
export function PassportBook({ subjectUuid }: { subjectUuid?: string }) {
  const t = useTranslations("pasaporte")
  const router = useRouter()
  const sessionUuid = usePasaporteUuid()
  const ownLink = !!subjectUuid && !!sessionUuid && subjectUuid.toLowerCase() === sessionUuid.toLowerCase()
  const visitor = !!subjectUuid && !ownLink
  const uuid = visitor ? subjectUuid : sessionUuid
  const data = usePassportData(uuid, { visitor })
  const reduced = useReducedMotion()
  const { layout, stageRef } = useBookLayout(visitor ? VISITOR_BAR : 0)
  const phone = layout.mode === "phone"
  // The owner has a passport once linked; a visitor reads one only if the registry has it.
  const issued = visitor ? !(data.profile.isError && isNotIssued(data.profile.error)) : !!uuid

  // Opening your own link is the owner's book: one address for it.
  useEffect(() => {
    if (ownLink) router.replace("/smartrotom/pasaporte")
  }, [ownLink, router])

  // ── Derived lists (the book's raw material) ───────────────────────────────
  const achievementsList = data.achievements.data
  const logrosList = data.logros.data
  const profile = data.profile.data
  const season = data.season.data

  const circuits = useMemo(() => circuitsOf(achievementsList ?? [], t), [achievementsList, t])
  // A visitor has no ledger: the stamps are the achievement ones, the taxi visas stay sealed.
  const stamps = useMemo(
    () => stampsFromHistory(achievementsList ?? [], visitor ? null : (data.ledger.data?.transactions ?? null), t),
    [achievementsList, data.ledger.data, visitor, t],
  )
  const milestones = useMemo(
    () => milestonesFromHistory(achievementsList ?? [], logrosList ?? [], profile, t),
    [achievementsList, logrosList, profile, t],
  )
  const achievementsById = useMemo(() => new Map((achievementsList ?? []).map((a) => [a.id, a])), [achievementsList])
  const logrosById = useMemo(() => new Map((logrosList ?? []).map((l) => [l.id, l])), [logrosList])

  const steps = useMemo(
    () =>
      nextSteps({
        circuits: circuits.map((c) => ({
          name: c.name,
          badges: c.badges.map((b) => ({ id: b.id, name: b.name, done: isEarned(b) })),
        })),
        season: season?.season
          ? {
              name: season.season.name,
              endsAt: season.season.endsAt ? String(season.season.endsAt) : null,
              standing: season.standing ? { ...season.standing, battles: season.standing.battles ?? 0 } : null,
              ladder: season.ladder ?? [],
            }
          : null,
        logros: (logrosList ?? []).map((l) => ({
          id: l.id,
          name: l.name,
          description: l.description,
          completed: !!l.completed,
          progress: l.progress,
          target: l.target,
          tier: l.tier,
        })),
        completionPct: profile?.completionPct ?? 0,
        classLadder: profile?.classLadder ?? [],
      }),
    [circuits, season, logrosList, profile],
  )

  // ── The book as data ──────────────────────────────────────────────────────
  const status = chapterStatus({
    profile: data.profile,
    stats: data.stats,
    team: data.team,
    achievements: data.achievements,
    logros: data.logros,
    season: data.season,
    ledger: visitor ? null : data.ledger,
  })

  const view: BookView = {
    issued,
    visitor,
    status,
    circuits: circuits.map((c) => ({ name: c.name, ids: c.badges.map((b) => b.id) })),
    ligas: (achievementsList ?? []).filter(isLiga).map((a) => a.id),
    frente: (achievementsList ?? []).filter(isFrente).map((a) => a.id),
    logros: (logrosList ?? []).map((l) => ({ id: l.id, category: l.category ?? "" })),
    stamps: stamps.map((s) => s.id),
    milestones: milestones.map((m) => m.id),
    battles: Array.isArray(season?.battles) ? season.battles.map((b) => String(b.replayId)) : null,
    ranking: Array.isArray(season?.ranking) ? season.ranking.length : null,
  }

  const spreads = buildSpreads(view, layout.mode)
  const positions = positionsOf(spreads, phone)
  const last = positions.length - 1

  // ── Where the book is open ────────────────────────────────────────────────
  // Anchored by CHAPTER as well as index: when a chapter's data lands (a skeleton spread becomes
  // four leaves) or the window changes mode, the reader stays in their chapter, not on whatever
  // happens to sit at the old index.
  const [nav, setNav] = useState<{ at: number; chapter: SpreadKey }>({ at: 0, chapter: "cover" })
  const rawAt = Math.max(0, Math.min(last, nav.at))
  const at = positions[rawAt]?.chapter === nav.chapter ? rawAt : firstPositionOf(positions, nav.chapter)
  const position = positions[at]
  const spread = spreads[position.spread]
  const current = position.chapter === "cover" || position.chapter === "back" ? null : (position.chapter as ChapterKey)

  const [selection, setSelection] = useState<BookSelection>(EMPTY_SELECTION)
  const [panel, setPanel] = useState<PanelKind | null>(null)
  const [menu, setMenu] = useState(false)
  const [replay, setReplay] = useState<{ data: ReplayData | null; title: string; battleId?: number } | null>(null)
  const [uv, setUv] = useState(false)
  const [turn, setTurn] = useState<{ dir: "next" | "prev"; n: number } | null>(null)
  const [announce, setAnnounce] = useState("")

  const turnCount = useRef(0)
  const turnTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const root = useRef<HTMLElement | null>(null)
  const setRoot = useCallback(
    (el: HTMLElement | null) => {
      root.current = el
      stageRef(el)
    },
    [stageRef],
  )
  useEffect(() => () => void (turnTimer.current && clearTimeout(turnTimer.current)), [])

  /**
   * Move to position `target`. Always closes the menu and any sheet (the book is turning under
   * them); `extra` lets a jump pick an item and open a sheet in the same step. Without motion
   * the page changes at once, no layer.
   */
  const goTo = (target: number, extra?: { select?: Partial<BookSelection>; panel?: PanelKind | null }) => {
    const to = Math.max(0, Math.min(last, target))
    const dir = to > at ? "next" : "prev"
    setMenu(false)
    setPanel(extra?.panel ?? null)
    setSelection((s) => ({ ...s, stamp: null, ...extra?.select }))
    if (to === at) return
    setNav({ at: to, chapter: positions[to].chapter })
    if (!reduced) {
      turnCount.current += 1
      setTurn({ dir, n: turnCount.current })
      if (turnTimer.current) clearTimeout(turnTimer.current)
      turnTimer.current = setTimeout(() => setTurn(null), TURN_MS)
    }
  }

  // After a turn, if focus fell to <body> (the control that had it is gone), keep it in the book
  // so the keyboard keeps working — the root is a script-only focus target.
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    const active = document.activeElement
    if (!active || active === document.body || !active.isConnected) root.current?.focus()
  }, [at])

  // The lamp is announced: its state change is visible on the paper but must be heard too.
  const lampRun = useRef(true)
  useEffect(() => {
    if (lampRun.current) {
      lampRun.current = false
      return
    }
    setAnnounce(uv ? t("lamp.announceOn") : t("lamp.announceOff"))
  }, [uv, t])

  const toggleUv = useCallback(() => setUv((v) => !v), [])

  const goChapter = (key: ChapterKey) => goTo(firstPositionOf(positions, key))

  const goFicha = (id: string, chapter: FichaChapter) => {
    const idx = positionWithItem(positions, id, chapter)
    if (idx < 0) return
    goTo(idx, { select: { [chapter]: id }, panel: phone ? "ficha" : null })
  }

  // ── What every chapter receives ───────────────────────────────────────────
  const retrySources: Record<ChapterKey, { refetch: () => void }[]> = {
    indice: [data.profile, data.achievements, data.logros, data.season, data.team],
    identidad: [data.profile, data.stats],
    equipo: [data.team],
    medallas: [data.achievements, data.logros],
    competiciones: [data.achievements, data.logros],
    temporada: [data.season],
    logros: [data.logros, data.achievements],
    bitacora: visitor ? [data.achievements] : [data.achievements, data.ledger],
    cronica: [data.achievements, data.logros, data.profile],
  }

  const book: BookApi = {
    uuid,
    issued,
    visitor,
    layout,
    phone,
    uv,
    data,
    status,
    achievements: achievementsById,
    logros: logrosById,
    circuits,
    stamps,
    milestones,
    steps,
    selection,
    select: {
      ficha: (chapter, id) => {
        setSelection((s) => ({ ...s, [chapter]: id }))
        if (phone) setPanel("ficha")
      },
      mon: (index) => {
        setSelection((s) => ({ ...s, mon: index }))
        if (phone) setPanel("mon")
      },
      stamp: (id) => {
        setSelection((s) => ({ ...s, stamp: id }))
        if (phone) setPanel(id ? "stamp" : null)
      },
    },
    go: {
      chapter: goChapter,
      ficha: goFicha,
      jump: (target: JumpTarget) =>
        target.type === "ficha" ? goFicha(target.id, target.chapter) : goChapter(target.chapter),
    },
    open: () => goChapter("indice"),
    replay: (data, title) => setReplay({ data, title }),
    replayBattle: (replayId, title) => setReplay({ data: null, title, battleId: replayId }),
    retry: (key) => retrySources[key].forEach((s) => s.refetch()),
  }

  // ── The keyboard: ONE document listener ───────────────────────────────────
  // MCEF often leaves focus on <body>, so a listener on the root would miss keys. It always
  // calls the latest closure through a ref, so it is bound once.
  const overlayOpen = menu || panel !== null || replay !== null
  const onKey = useRef<(e: KeyboardEvent) => void>(() => undefined)
  const rotom = useRef("")
  onKey.current = (e) => {
    const target = e.target as HTMLElement | null
    const tag = target?.tagName
    const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!target?.isContentEditable
    const action = keyAction(e.key, {
      shift: e.shiftKey,
      alt: e.altKey,
      ctrl: e.ctrlKey,
      meta: e.metaKey,
      targetTag: tag,
      editable: target?.isContentEditable,
      overlayOpen,
      issued,
      buffer: rotom.current,
    })
    if (!inField && !overlayOpen && !e.altKey && !e.ctrlKey && !e.metaKey) {
      rotom.current = nextRotomBuffer(rotom.current, e.key)
    }

    switch (action.type) {
      case "next":
        goTo(at + 1)
        break
      case "prev":
        goTo(at - 1)
        break
      case "home":
      case "cover":
        goTo(0)
        break
      case "end":
        goTo(last)
        break
      case "chapter":
        goChapter(CHAPTERS[action.n - 1].key)
        break
      case "lamp":
        toggleUv()
        break
      case "closeSlip":
        if (selection.stamp) setSelection((s) => ({ ...s, stamp: null }))
        break
    }
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey.current(e)
    document.addEventListener("keydown", handler)
    return () => document.removeEventListener("keydown", handler)
  }, [])

  // ── Render ────────────────────────────────────────────────────────────────
  const ficha =
    current && FICHA_CHAPTERS.includes(current)
      ? { chapter: current as FichaChapter, id: selection[current as FichaChapter] }
      : null

  const onPhoneCover = phone && position.chapter === "cover"
  const rootStyle = {
    "--ps-pw": `${onPhoneCover ? 262 : layout.geo.pw}px`,
    "--ps-ph": `${onPhoneCover ? 372 : layout.geo.ph}px`,
    "--ps-tab": `${layout.geo.tab}px`,
    "--ps-bar": `${layout.geo.bar}px`,
  } as CSSProperties

  const name = profile?.username
  const label = issued && name ? t("book.region", { name }) : t("book.regionPlain")

  return (
    <section
      ref={setRoot}
      role="region"
      aria-label={label}
      tabIndex={-1}
      data-mode={layout.mode}
      data-pw={layout.pageWidth}
      data-uv={uv ? "on" : "off"}
      style={rootStyle}
      // unslop-anything-ignore focus-removed
      className="group/book relative flex min-h-0 flex-1 flex-col text-ps-chrome-fg outline-none"
    >
      {visitor && (
        <div
          style={{ height: VISITOR_BAR }}
          className="relative z-[2] flex flex-none items-center justify-center gap-2 border-b border-ps-gild-hi/25 bg-ps-navy-deep/80 px-3 text-[0.8125rem] text-ps-chrome-fg group-data-[mode=phone]/book:gap-1.5 group-data-[mode=phone]/book:text-xs"
        >
          <Icon name="eye" className="h-4 w-4 flex-none text-ps-gild-hi group-data-[mode=phone]/book:hidden" />
          <span className="min-w-0 truncate">{name ? t("visitor.bar") : t("visitor.barBare")}</span>
          {name && <b className="max-w-[45%] flex-none truncate font-semibold text-ps-gild-hi">{name}</b>}
          <span className="flex-none rounded-full border border-ps-gild-hi/40 px-2 py-px font-ps-mono text-[0.6875rem] font-medium text-ps-gild-hi">
            {t("visitor.readOnly")}
          </span>
        </div>
      )}

      <BookSpread
        book={book}
        spread={spread}
        position={position}
        at={at}
        total={positions.length}
        turn={turn}
        current={current}
        onTurn={(dir) => goTo(at + (dir === "next" ? 1 : -1))}
        onChapter={goChapter}
        onCloseSlip={() => setSelection((s) => ({ ...s, stamp: null }))}
      />

      <BookBar
        mode={layout.mode}
        issued={issued}
        readout={readout(positions, at)}
        atStart={at <= 0}
        atEnd={at >= last}
        uv={uv}
        offline={status.equipo === "offline"}
        menuOpen={menu}
        onPrev={() => goTo(at - 1)}
        onNext={() => goTo(at + 1)}
        onChapter={goChapter}
        onToggleUv={toggleUv}
        onMenu={() => setMenu((m) => !m)}
        onChapters={() => setPanel("chapters")}
      />

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      <BookOverlays
        book={book}
        mode={layout.mode}
        menu={menu}
        panel={panel}
        ficha={ficha}
        replayOpen={replay !== null}
        onCloseMenu={() => setMenu(false)}
        onClosePanel={() => {
          setPanel(null)
          setSelection((s) => (s.stamp ? { ...s, stamp: null } : s))
        }}
        onCover={() => goTo(0)}
        onBack={() => goTo(last)}
        onChapter={goChapter}
      />

      {replay && (
        <ReplayModal
          replayData={replay.data}
          battle={replay.battleId !== undefined && uuid ? { uuid, replayId: replay.battleId } : undefined}
          title={replay.title}
          onClose={() => setReplay(null)}
        />
      )}
    </section>
  )
}
