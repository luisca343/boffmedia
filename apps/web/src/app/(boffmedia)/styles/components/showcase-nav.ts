import * as React from "react"
import type { Chapter } from "./showcase-data"

// Hash navigation for the components showcase. Pure functions (tested in node) plus one hook
// that page.tsx uses once. No directive: it is imported only by client code.

/** Distance in px between the top of the viewport and a section after a jump (sticky nav + gap). */
export const SCROLL_OFFSET = 110

/** localStorage key of the open chapter. Used only when the URL carries no resolvable hash. */
export const GRP_KEY = "bm-sc3-chapter"

/** Resolves `#id` (any of: `#id`, `id`, ` #id `, `#pf%2Didentidad`) to the chapter that holds the section.
 *  Malformed escapes, empty input and unknown ids give null; this function never throws. */
export function resolveHash(hash: string, chapters: readonly Chapter[]): { chapter: string; section: string } | null {
  let h = hash.trim()
  if (h.startsWith("#")) h = h.slice(1)
  h = h.trim()
  if (!h) return null
  try {
    h = decodeURIComponent(h)
  } catch {
    return null
  }
  for (const c of chapters) {
    if (c.sections.some((s) => s.id === h)) return { chapter: c.name, section: h }
  }
  return null
}

/** The href of a section link: `#` + the encoded id. */
export function sectionHref(id: string): string {
  return "#" + encodeURIComponent(id)
}

export function firstSectionId(c: Chapter): string {
  return c.sections[0].id
}

interface Pending {
  id: string
  chapter: string
  focus: boolean
}

const RELEASE_MS = 1000
const CORRECT_AT = 8
const HOLD_RELEASE_PX = 48

function hashTargetExists(href: string): boolean {
  let id = href.trim().replace(/^#/, "")
  if (!id) return false
  try {
    id = decodeURIComponent(id)
  } catch {
    return false
  }
  return document.getElementById(id) !== null
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function useShowcaseNav(opts: {
  chapters: readonly Chapter[]
  chapter: string
  setChapter: (name: string) => void
}): {
  /** Scroll-spy section id. */
  active: string
  /** Text for the polite live region. */
  announcement: string
  navigate: (id: string, how?: { push?: boolean; focus?: boolean }) => void
  /** Delegated on <main>: turns plain left clicks on `a[href^="#"]` into in-page navigation. */
  onAnchorClick: (e: React.MouseEvent) => void
} {
  const { chapters, chapter, setChapter } = opts
  const [active, setActive] = React.useState(chapters[0].sections[0].id)
  const [announcement, setAnnouncement] = React.useState("")

  // Latest values for the long-lived listeners.
  const chapterRef = React.useRef(chapter)
  chapterRef.current = chapter
  const setChapterRef = React.useRef(setChapter)
  setChapterRef.current = setChapter
  const activeRef = React.useRef(active)
  const pending = React.useRef<Pending | null>(null)
  const locked = React.useRef(false)
  const releaseTimer = React.useRef<number | undefined>(undefined)
  const releaseFn = React.useRef<(() => void) | null>(null)
  // The section a jump landed on stays "active" until the user scrolls, so the spy cannot flip the URL
  // to a neighbour when the target is short or the page ends before it can reach the top.
  const hold = React.useRef<string | null>(null)
  // scrollY once the jump settled: a later scroll more than HOLD_RELEASE_PX away is the reader (scrollbar drag included).
  const settledY = React.useRef<number | null>(null)
  // localStorage is read once, before the persist effect overwrites it (the mount effect may run twice).
  const stored = React.useRef<string | null | undefined>(undefined)

  const setActiveId = React.useCallback((id: string) => {
    activeRef.current = id
    setActive(id)
  }, [])

  const cancelLock = React.useCallback(() => {
    window.clearTimeout(releaseTimer.current)
    if (releaseFn.current) window.removeEventListener("scrollend", releaseFn.current)
    releaseFn.current = null
    locked.current = false
  }, [])

  // Scroll to a section, holding the spy off until the scroll settles; then one correction pass,
  // because content mounting above the target can shift it.
  const scrollToId = React.useCallback(
    (id: string): HTMLElement | null => {
      const el = document.getElementById(id)
      if (!el) return null
      cancelLock()
      locked.current = true
      settledY.current = null
      const top = () => el.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET
      window.scrollTo({ top: top(), behavior: prefersReducedMotion() ? "auto" : "smooth" })
      const release = () => {
        cancelLock()
        if (Math.abs(el.getBoundingClientRect().top - SCROLL_OFFSET) > CORRECT_AT) window.scrollTo({ top: top(), behavior: "auto" })
        settledY.current = window.scrollY
      }
      releaseFn.current = release
      window.addEventListener("scrollend", release, { once: true })
      releaseTimer.current = window.setTimeout(release, RELEASE_MS)
      return el
    },
    [cancelLock],
  )

  const flush = React.useCallback(
    (p: Pending) => {
      const el = scrollToId(p.id)
      if (!el) return
      setActiveId(p.id)
      hold.current = p.id
      if (p.focus) el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
    },
    [scrollToId, setActiveId],
  )

  const navigate = React.useCallback(
    (id: string, how?: { push?: boolean; focus?: boolean }) => {
      const target = resolveHash(id, chapters)
      if (!target) return
      const push = how?.push ?? true
      const focus = how?.focus ?? true
      if (push) {
        const href = sectionHref(target.section)
        if (window.location.hash !== href) window.history.pushState(null, "", href)
      }
      const p: Pending = { id: target.section, chapter: target.chapter, focus }
      pending.current = p
      if (target.chapter !== chapterRef.current) {
        const c = chapters.find((x) => x.name === target.chapter)
        const label = c?.sections.find((s) => s.id === target.section)?.label ?? target.section
        setAnnouncement(`Capítulo ${target.chapter}: ${label}`)
        setChapterRef.current(target.chapter)
      } else {
        pending.current = null
        flush(p)
      }
    },
    [chapters, flush],
  )

  // Mount: the hash wins over the persisted chapter, so a shared link opens its section.
  // Declared before the chapter effect so `pending` is set when that one first runs.
  React.useEffect(() => {
    const target = resolveHash(window.location.hash, chapters)
    if (target) {
      pending.current = { id: target.section, chapter: target.chapter, focus: true }
      if (target.chapter !== chapterRef.current) setChapterRef.current(target.chapter)
      return
    }
    if (stored.current === undefined) {
      try {
        stored.current = localStorage.getItem(GRP_KEY)
      } catch {
        stored.current = null
      }
    }
    const v = stored.current
    if (v && chapters.some((g) => g.name === v)) setChapterRef.current(v)
  }, [chapters])

  // Chapter switch: persist, then either land on the pending section or go to the catalog top.
  React.useEffect(() => {
    try {
      localStorage.setItem(GRP_KEY, chapter)
    } catch {
      /* noop */
    }
    const p = pending.current
    if (p && p.chapter === chapter) {
      setActiveId(p.id)
      // `pending` is cleared only when the scroll really starts: if this effect is cleaned up and
      // re-run before the frames fire (StrictMode), the second run must still find the target.
      let raf2 = 0
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          pending.current = null
          flush(p)
        })
      })
      return () => {
        window.cancelAnimationFrame(raf1)
        window.cancelAnimationFrame(raf2)
      }
    }
    // No pending target: a restored chapter. The page stays where it is (no scroll past the hero).
    const c = chapters.find((g) => g.name === chapter)
    if (c) setActiveId(firstSectionId(c))
  }, [chapter, chapters, flush, setActiveId])

  // Scroll spy: follows the visible section and keeps the hash in step (replaceState, no history entry).
  React.useEffect(() => {
    const c = chapters.find((g) => g.name === chapter)
    if (!c) return
    const ids = c.sections.map((s) => s.id)
    let raf = 0
    const spy = () => {
      if (locked.current || hold.current) return
      let cur = ids[0]
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) cur = id
      }
      if (cur === activeRef.current) return
      setActiveId(cur)
      window.history.replaceState(window.history.state, "", sectionHref(cur))
    }
    const onScroll = () => {
      if (hold.current && settledY.current !== null && Math.abs(window.scrollY - settledY.current) > HOLD_RELEASE_PX) hold.current = null
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        spy()
      })
    }
    // The first user input after a jump releases the hold.
    const release = () => {
      hold.current = null
    }
    const inputs = ["wheel", "touchmove", "keydown", "pointerdown"] as const
    window.addEventListener("scroll", onScroll, { passive: true })
    for (const t of inputs) window.addEventListener(t, release, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      for (const t of inputs) window.removeEventListener(t, release)
      window.cancelAnimationFrame(raf)
    }
  }, [chapter, chapters, setActiveId])

  // Back / Forward (and a typed hash): the one hashchange listener.
  React.useEffect(() => {
    const onHash = () => {
      const target = resolveHash(window.location.hash, chapters)
      if (target) navigate(target.section, { push: false, focus: false })
    }
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [chapters, navigate])

  React.useEffect(() => cancelLock, [cancelLock])

  const onAnchorClick = React.useCallback(
    (e: React.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const t = e.target
      if (!(t instanceof Element)) return
      const a = t.closest<HTMLAnchorElement>('a[href^="#"]')
      if (!a) return
      const tgt = a.getAttribute("target")
      if (tgt && tgt !== "_self") return
      const href = a.getAttribute("href") ?? ""
      const target = resolveHash(href, chapters)
      if (!target) {
        // A specimen link (`href="#"`, a dead hash) must not throw the reader to the top or blank the hash.
        // A hash that names a real element (LegalDoc's own index) is left to the browser.
        if (!hashTargetExists(href)) e.preventDefault()
        return
      }
      e.preventDefault()
      navigate(target.section, { push: true, focus: true })
    },
    [chapters, navigate],
  )

  return { active, announcement, navigate, onAnchorClick }
}
