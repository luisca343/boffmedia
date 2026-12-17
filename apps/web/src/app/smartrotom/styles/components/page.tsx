"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Icon } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus"
import { CHAPTERS, DOMAINS, DOMAIN_META, chapterBySlug, chapterHref, chapterKey, chapterOf, chapterSlug, type Chapter } from "./showcase-data"
import { DISPLAY, DISPLAY_EM, GRP_KEY, Kicker, MONO_LABEL, norm, sideLink } from "./showcase-shared"
import { SrBasesChapter } from "./_chapters/SrBasesChapter"
import { SrPrimitivasChapter } from "./_chapters/SrPrimitivasChapter"
import { SrIconosChapter } from "./_chapters/SrIconosChapter"
import { SbBasesChapter } from "./_chapters/SbBasesChapter"
import { SbPrimitivasChapter } from "./_chapters/SbPrimitivasChapter"
import { SbDatosChapter } from "./_chapters/SbDatosChapter"
import { CaBasesChapter } from "./_chapters/CaBasesChapter"
import { CaMensajeriaChapter } from "./_chapters/CaMensajeriaChapter"
import { NtBasesChapter } from "./_chapters/NtBasesChapter"
import { NtPrimitivasChapter } from "./_chapters/NtPrimitivasChapter"
import { PkBasesChapter } from "./_chapters/PkBasesChapter"
import { PkPrimitivasChapter } from "./_chapters/PkPrimitivasChapter"
import { TubeKitChapter } from "./_chapters/TubeKitChapter"
import { TwitchKitChapter } from "./_chapters/TwitchKitChapter"
import { MsBasesChapter } from "./_chapters/MsBasesChapter"
import { MsPrimitivasChapter } from "./_chapters/MsPrimitivasChapter"
import { MsTableroChapter } from "./_chapters/MsTableroChapter"
import { ArBasesChapter } from "./_chapters/ArBasesChapter"
import { ArPrimitivasChapter } from "./_chapters/ArPrimitivasChapter"
import { ArCabinaChapter } from "./_chapters/ArCabinaChapter"
import { FtBasesChapter } from "./_chapters/FtBasesChapter"
import { FtPrimitivasChapter } from "./_chapters/FtPrimitivasChapter"
import { FtQuioscoChapter } from "./_chapters/FtQuioscoChapter"
import { PcBasesChapter } from "./_chapters/PcBasesChapter"
import { PcPrimitivasChapter } from "./_chapters/PcPrimitivasChapter"
import { PcAlmacenChapter } from "./_chapters/PcAlmacenChapter"
import { RkBasesChapter } from "./_chapters/RkBasesChapter"
import { RkPrimitivasChapter } from "./_chapters/RkPrimitivasChapter"
import { WpBasesChapter } from "./_chapters/WpBasesChapter"
import { WpPrimitivasChapter } from "./_chapters/WpPrimitivasChapter"
import { RkNidoChapter } from "./_chapters/RkNidoChapter"
import { PsBasesChapter } from "./_chapters/PsBasesChapter"
import { PsPrimitivasChapter } from "./_chapters/PsPrimitivasChapter"
import { PsDocumentoChapter } from "./_chapters/PsDocumentoChapter"
import { GjBasesChapter } from "./_chapters/GjBasesChapter"
import { GjPrimitivasChapter } from "./_chapters/GjPrimitivasChapter"
import { GjTallerChapter } from "./_chapters/GjTallerChapter"
import { GpBasesChapter } from "./_chapters/GpBasesChapter"
import { GpPrimitivasChapter } from "./_chapters/GpPrimitivasChapter"
import { GpItinerarioChapter } from "./_chapters/GpItinerarioChapter"
import { GbBasesChapter } from "./_chapters/GbBasesChapter"
import { GbPrimitivasChapter } from "./_chapters/GbPrimitivasChapter"
import { GbRedChapter } from "./_chapters/GbRedChapter"
import { GbSenalizacionChapter } from "./_chapters/GbSenalizacionChapter"
import { GbConservacionChapter } from "./_chapters/GbConservacionChapter"
import { GbSupervisionChapter } from "./_chapters/GbSupervisionChapter"

// Chapter names repeat across domains ("Bases" ×6), so views are keyed by `dom/name`.
const CHAPTER_VIEWS: Record<string, React.ComponentType> = {
  "Sistema/Bases": SrBasesChapter,
  "Sistema/Primitivas": SrPrimitivasChapter,
  "Sistema/Iconos": SrIconosChapter,
  "Starbank/Bases": SbBasesChapter,
  "Starbank/Primitivas": SbPrimitivasChapter,
  "Starbank/Datos": SbDatosChapter,
  "ChatApp/Bases": CaBasesChapter,
  "ChatApp/Mensajería": CaMensajeriaChapter,
  "Notas/Bases": NtBasesChapter,
  "Notas/Primitivas": NtPrimitivasChapter,
  "Pokédex/Bases": PkBasesChapter,
  "Pokédex/Primitivas": PkPrimitivasChapter,
  "MewTube/Kit": TubeKitChapter,
  "MewTwitch/Kit": TwitchKitChapter,
  "Misiones/Bases": MsBasesChapter,
  "Misiones/Primitivas": MsPrimitivasChapter,
  "Misiones/Tablón": MsTableroChapter,
  "Arcade/Bases": ArBasesChapter,
  "Arcade/Primitivas": ArPrimitivasChapter,
  "Arcade/Cabina": ArCabinaChapter,
  "Furret Today/Bases": FtBasesChapter,
  "Furret Today/Primitivas": FtPrimitivasChapter,
  "Furret Today/Quiosco": FtQuioscoChapter,
  "PC/Bases": PcBasesChapter,
  "PC/Primitivas": PcPrimitivasChapter,
  "PC/Almacén": PcAlmacenChapter,
  "Rooker/Bases": RkBasesChapter,
  "Rooker/Primitivas": RkPrimitivasChapter,
  "Rooker/Nido": RkNidoChapter,
  "Wigglypop/Bases": WpBasesChapter,
  "Wigglypop/Primitivas": WpPrimitivasChapter,
  "Pasaporte/Bases": PsBasesChapter,
  "Pasaporte/Primitivas": PsPrimitivasChapter,
  "Pasaporte/Documento": PsDocumentoChapter,
  "Garaje/Bases": GjBasesChapter,
  "Garaje/Primitivas": GjPrimitivasChapter,
  "Garaje/Taller": GjTallerChapter,
  "GPS/Bases": GpBasesChapter,
  "GPS/Primitivas": GpPrimitivasChapter,
  "GPS/Itinerario": GpItinerarioChapter,
  "Gobierno/Bases": GbBasesChapter,
  "Gobierno/Primitivas": GbPrimitivasChapter,
  "Gobierno/Red viaria": GbRedChapter,
  "Gobierno/Señalización": GbSenalizacionChapter,
  "Gobierno/Conservación": GbConservacionChapter,
  "Gobierno/Supervisión": GbSupervisionChapter,
}

// The URL is the state: `?c=<chapter slug>&s=<anchor id>`. A hash would make the browser scroll the
// target into view on load (which also scrolls AppWrapper's overflow-hidden ancestors) and never
// reaches useSearchParams, so both live in the query. localStorage only answers "no ?c".
export default function SmartRotomComponentsShowcase() {
  return (
    <React.Suspense fallback={null}>
      <Showcase />
    </React.Suspense>
  )
}

// A link click or Enter in search queues one of these; the jump effect runs it once the URL (and
// with it the chapter) has committed. Back/Forward and cold loads jump from the URL alone.
interface Intent {
  slug: string
  anchor: string | null
  smooth: boolean
  focus: boolean
}

function Showcase() {
  const router = useRouter()
  const params = useSearchParams()
  const cParam = params.get("c")
  const sParam = params.get("s") || null
  const urlChapter = chapterBySlug(cParam)

  const [fallback, setFallback] = React.useState<Chapter | null>(null)
  const chapter = urlChapter ?? fallback ?? CHAPTERS[0]
  const slug = chapterSlug(chapter)
  const gi = CHAPTERS.indexOf(chapter)
  const ActiveView = CHAPTER_VIEWS[chapterKey(chapter)]

  const [q, setQ] = React.useState("")
  const [active, setActive] = React.useState(chapter.sections[0].id)
  const [openDoms, setOpenDoms] = React.useState<Set<string>>(() => new Set([chapter.dom]))
  const [nonce, setNonce] = React.useState(0)
  const findRef = React.useRef<HTMLInputElement>(null)
  // SmartRotom's AppWrapper is fixed-height + `overflow-hidden`, so this page scrolls
  // INTERNALLY. Every scroll/spy calculation is relative to this
  // container, not the window — the Boffmedia showcase can use `window` because its
  // shell window-scrolls; here that would silently never fire.
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const intentRef = React.useRef<Intent | null>(null)
  const seenRef = React.useRef<{ slug: string; anchor: string | null } | null>(null)
  const prevSlug = React.useRef<string | null>(null)

  const chapters = CHAPTERS

  // No (or unknown) ?c → the stored chapter, else the first; the URL is then replaced so it carries c.
  React.useEffect(() => {
    if (urlChapter) return
    let stored: Chapter | undefined
    try {
      stored = chapterOf(localStorage.getItem(GRP_KEY))
    } catch {
      /* noop */
    }
    const target = stored ?? CHAPTERS[0]
    setFallback(target)
    router.replace(chapterHref(target), { scroll: false })
  }, [urlChapter, router])

  // chapter change → persist, open its domain
  React.useEffect(() => {
    setOpenDoms((s) => (s.has(chapter.dom) ? s : new Set([...s, chapter.dom])))
    if (!urlChapter) return
    try {
      localStorage.setItem(GRP_KEY, slug)
    } catch {
      /* noop */
    }
  }, [slug, urlChapter, chapter.dom])

  // scroll spy — against the internal container; reads the scroll, never writes the URL
  React.useEffect(() => {
    const root = scrollRef.current
    if (!root) return
    const ids = chapter.sections.map((s) => s.id)
    let raf = 0
    const spy = () => {
      raf = 0
      const top = root.getBoundingClientRect().top
      let cur = ids[0]
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top - top < root.clientHeight * 0.35) cur = id
      }
      setActive(cur)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(spy)
    }
    spy()
    root.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      root.removeEventListener("scroll", onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [slug])

  // The jump: runs after the chapter has committed, scrolls only the internal container.
  React.useLayoutEffect(() => {
    const root = scrollRef.current
    if (!root) return
    const prev = seenRef.current
    const urlChanged = !prev || prev.slug !== slug || prev.anchor !== sParam
    seenRef.current = { slug, anchor: sParam }

    let intent = intentRef.current
    if (intent && intent.slug === slug && intent.anchor === sParam) {
      intentRef.current = null
    } else if (intent && !urlChanged) {
      return // a click is waiting for its URL to commit
    } else {
      intentRef.current = null
      intent = null
    }

    const el = sParam ? document.getElementById(sParam) : null
    const target = el && root.contains(el) ? el : null
    const margin = target ? parseFloat(getComputedStyle(target).scrollMarginTop) || 0 : 0
    const top = target ? target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - margin : 0
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const smooth = !!intent?.smooth && !reduce && prevSlug.current === slug
    prevSlug.current = slug
    root.scrollTo({ top: Math.max(0, top), behavior: smooth ? "smooth" : "auto" })

    const section = target ? (target.closest("section[id]") as HTMLElement | null) : null
    setActive(section?.id ?? chapter.sections[0].id)

    if (intent?.focus && target) {
      const heading = target.matches("h1,h2,h3,h4") ? target : target.querySelector<HTMLElement>("h2,h4")
      heading?.focus({ preventScroll: true })
    }
  }, [slug, sParam, nonce, chapter])

  // "/" focuses search
  React.useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const tag = (document.activeElement && document.activeElement.tagName) || ""
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
        e.preventDefault()
        findRef.current?.focus()
      }
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
  }, [])

  const queueJump = (ch: Chapter, anchor: string | null) => {
    intentRef.current = { slug: chapterSlug(ch), anchor, smooth: true, focus: !!anchor }
    setNonce((n) => n + 1)
  }
  // Plain clicks only: a modified click opens a tab and must not move this one.
  const onLink = (ch: Chapter, anchor: string | null, clear = false) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    if (clear) setQ("")
    queueJump(ch, anchor)
  }

  const hits = React.useMemo(() => {
    if (!q.trim()) return null
    const nq = norm(q.trim())
    const out: { id: string; label: string; chapter: Chapter }[] = []
    chapters.forEach((g) =>
      g.sections.forEach((s) => {
        if (norm(s.label).includes(nq) || norm(g.name).includes(nq) || norm(g.dom).includes(nq))
          out.push({ id: s.id, label: s.label, chapter: g })
      }),
    )
    return out
  }, [q, chapters])

  const status = hits
    ? hits.length
      ? `${hits.length} ${hits.length === 1 ? "resultado" : "resultados"}`
      : `Sin resultados para «${q.trim()}»`
    : ""

  const toggleDom = (name: string) =>
    setOpenDoms((s) => {
      const n = new Set(s)
      if (n.has(name)) n.delete(name)
      else n.add(name)
      return n
    })

  const totalSections = chapters.reduce((n, g) => n + g.sections.length, 0)
  const prevCh = gi > 0 ? chapters[gi - 1] : null
  const nextCh = gi < chapters.length - 1 ? chapters[gi + 1] : null

  return (
    // Pin the shell to an explicit height instead of chaining `h-full` up through
    // AppWrapper's flex tree: the shell is `overflow-hidden`, so if the height fails to
    // resolve the content simply grows and gets clipped with nothing to scroll. Every
    // real SmartRotom app roots itself the same way (`100dvh` minus the 3rem Rotom nav).
    <div className="flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 overflow-hidden bg-sr-bg text-sr-txt">
      <div ref={scrollRef} className="h-full w-full overflow-y-auto overscroll-contain">
        <main className="mx-auto w-full max-w-[80rem] px-6 md:px-10">
        <div className="pt-[2.125rem]">
          <Kicker>Sistema de diseño · SmartRotom</Kicker>
          <h1 className={cn(DISPLAY, DISPLAY_EM, "text-[clamp(2.5rem,11vw,4.5rem)]/[0.92] mt-[0.875rem] mb-[0.625rem] break-words")}>
            Componentes de <em>SmartRotom</em>
          </h1>
          {/* The count is read off DOMAINS, not written in prose — it has gone stale
              once per migration otherwise. */}
          <p className="text-sr-txt-muted max-w-[68ch]">
            SmartRotom no es un sistema, son <strong className="text-sr-txt">{DOMAINS.length}</strong>: el chrome{" "}
            <code className="font-mono text-[0.8125rem] text-sr-accent">sr-*</code> y un vocabulario de tokens por app. Cada espécimen se monta dentro de su propia raíz de ámbito, así que se ve
            exactamente como en la app real.
          </p>
          <p className={cn(MONO_LABEL, "mt-3 text-sr-txt-dim normal-case tracking-[0.1em]")}>
            {DOMAINS.length} sistemas · {chapters.length} capítulos · {totalSections} secciones — navega por sistema o pulsa{" "}
            <kbd className="border border-solid border-sr-line px-[0.3125rem] py-px">/</kbd> para buscar
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[14.375rem_1fr] gap-8 lg:gap-12 items-start pt-10">
          {/* ── index ── */}
          <aside className="lg:sticky lg:top-0 max-h-[48vh] lg:max-h-[calc(100dvh_-_8rem)] overflow-hidden flex flex-col lg:pt-1">
            {/* The ring is painted on the wrapper (the input keeps outline-0), and the 4px inset
                keeps it inside the aside's overflow clip. */}
            <div className="flex-none flex items-center gap-[0.5625rem] border border-solid border-sr-line bg-sr-panel py-[0.625rem] px-3 mt-1 mx-1 mb-3 text-sr-txt-dim transition-[border-color] duration-[140ms] focus-within:border-sr-accent focus-within:text-sr-txt-muted focus-within:[outline:2px_solid_var(--sr-focus)] focus-within:[outline-offset:3px]">
              <SearchGlyph />
              <input
                ref={findRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar componente…"
                aria-label="Buscar componente"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setQ("")
                    ;(e.target as HTMLInputElement).blur()
                  }
                  if (e.key === "Enter" && hits && hits[0]) {
                    const h = hits[0]
                    queueJump(h.chapter, h.id)
                    router.push(chapterHref(h.chapter, h.id), { scroll: false })
                    setQ("")
                  }
                }}
                className="flex-1 min-w-0 bg-transparent border-0 outline-0 text-sr-txt font-mono text-[0.75rem] leading-[1.2] tracking-[0.04em] placeholder:text-sr-txt-dim"
              />
              {q ? (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() => {
                    setQ("")
                    findRef.current?.focus()
                  }}
                  className={cn("bg-transparent border-0 cursor-pointer text-sr-txt-muted text-[0.6875rem] px-1 py-[2px] hover:text-sr-txt", SR_FOCUS_RING)}
                >
                  ✕
                </button>
              ) : (
                <kbd aria-hidden className="font-mono text-[0.6875rem] leading-none text-sr-txt-dim border border-solid border-sr-line px-[0.375rem] py-[3px]">
                  /
                </kbd>
              )}
            </div>
            <p role="status" aria-live="polite" className="sr-only">
              {status}
            </p>

            <nav aria-label="Índice del sistema de diseño" className="overflow-y-auto overscroll-contain grid content-start gap-[2px] min-h-0 p-1">
              {hits ? (
                hits.length ? (
                  hits.map((h) => (
                    <Link
                      key={h.chapter.dom + h.chapter.name + h.id}
                      href={chapterHref(h.chapter, h.id)}
                      scroll={false}
                      onClick={onLink(h.chapter, h.id, true)}
                      className={cn(
                        sideLink,
                        "grid gap-[0.3125rem] border-sr-line text-sr-txt-muted normal-case tracking-[0.04em] leading-[1.2] hover:text-sr-txt hover:bg-sr-panel",
                      )}
                    >
                      {h.label}
                      <span className="text-[0.6875rem] tracking-[0.16em] uppercase text-sr-txt-dim">
                        {h.chapter.dom} · {h.chapter.name}
                      </span>
                    </Link>
                  ))
                ) : (
                  <span className="py-3 px-[0.875rem] font-mono text-[0.6875rem] leading-[1.6] text-sr-txt-dim">
                    Sin resultados para «{q.trim()}»
                  </span>
                )
              ) : (
                DOMAINS.map((d, di) => {
                  const dOpen = openDoms.has(d.name)
                  const dCur = d.chapters.some((g) => g === chapter)
                  const meta = DOMAIN_META[d.name]
                  const listId = `sr-index-dom-${di}`
                  return (
                    <div key={d.name} className="grid gap-[2px] mt-[0.875rem] first:mt-0">
                      <button
                        type="button"
                        aria-expanded={dOpen}
                        aria-controls={listId}
                        onClick={() => toggleDom(d.name)}
                        className={cn(
                          "flex items-center gap-[0.5625rem] w-full text-left bg-transparent border-0 cursor-pointer pt-[0.625rem] pr-[0.875rem] pb-2 pl-px font-mono text-[0.6875rem] font-bold leading-none tracking-[0.2em] uppercase transition-colors duration-[140ms]",
                          SR_FOCUS_RING,
                          dCur ? "text-sr-txt-muted hover:text-sr-txt" : "text-sr-txt-dim hover:text-sr-txt",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "flex-none w-[0.4375rem] h-[0.4375rem] rotate-45 transition-colors duration-[140ms]",
                            dOpen ? "bg-sr-accent" : "bg-sr-line-2",
                          )}
                        />
                        {d.name}
                        <span className="ml-auto font-medium text-sr-txt-dim tracking-[0.06em]">{meta?.ns}</span>
                        <span
                          aria-hidden
                          className={cn(
                            "flex-none w-0 h-0 border-l-[4px] border-l-current border-y-[3.5px] border-y-transparent opacity-60 transition-transform duration-[140ms]",
                            dOpen && "rotate-90",
                          )}
                        />
                      </button>
                      <div id={listId} className={dOpen ? "grid gap-[2px]" : "hidden"}>
                        {dOpen &&
                          d.chapters.map((g) => {
                            const open = g === chapter
                            return (
                              <div key={chapterKey(g)} className="grid gap-[2px]">
                                <Link
                                  href={chapterHref(g)}
                                  scroll={false}
                                  aria-current={open ? "page" : undefined}
                                  onClick={onLink(g, null)}
                                  className={cn(
                                    "flex items-center gap-[0.5625rem] w-full text-left no-underline border-l-[3px] border-solid cursor-pointer py-[0.625rem] px-[0.875rem] font-mono text-[0.6875rem] font-bold leading-none tracking-[0.14em] uppercase transition-[color,border-color,background] duration-[140ms]",
                                    SR_FOCUS_RING,
                                    open
                                      ? "text-sr-txt border-l-sr-accent bg-sr-panel"
                                      : "text-sr-txt-muted border-l-sr-line hover:text-sr-txt hover:bg-sr-panel",
                                  )}
                                >
                                  <span
                                    aria-hidden
                                    className={cn(
                                      "flex-none w-0 h-0 border-l-[4px] border-l-current border-y-[3.5px] border-y-transparent opacity-60 transition-transform duration-[140ms]",
                                      open && "rotate-90",
                                    )}
                                  />
                                  {g.name}
                                  <span className="ml-auto font-medium text-[0.6875rem] text-sr-txt-dim">{g.sections.length}</span>
                                </Link>
                                {open &&
                                  g.sections.map((s) => (
                                    <Link
                                      key={s.id}
                                      href={chapterHref(g, s.id)}
                                      scroll={false}
                                      aria-current={active === s.id ? "location" : undefined}
                                      onClick={onLink(g, s.id)}
                                      className={cn(
                                        sideLink,
                                        "pl-[1.6875rem]",
                                        active === s.id
                                          ? "text-sr-txt border-l-sr-accent bg-sr-panel"
                                          : "text-sr-txt-muted border-l-sr-line hover:text-sr-txt hover:bg-sr-panel",
                                      )}
                                    >
                                      {s.label}
                                    </Link>
                                  ))}
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  )
                })
              )}
            </nav>
          </aside>

          {/* ── main ── */}
          <div className="min-w-0 pb-[5.625rem]">
            {ActiveView ? <ActiveView /> : null}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-solid border-sr-line pt-6">
              {prevCh ? (
                <Link
                  href={chapterHref(prevCh)}
                  scroll={false}
                  onClick={onLink(prevCh, null)}
                  className={cn(
                    "grid gap-[0.4375rem] text-left no-underline bg-sr-panel border border-solid border-sr-line text-sr-txt cursor-pointer py-[0.875rem] px-5 min-w-0 flex-1 sm:flex-none sm:min-w-[11.875rem] transition-[border-color,background] duration-[140ms] hover:border-sr-accent hover:bg-sr-panel-2",
                    SR_FOCUS_RING,
                  )}
                >
                  <small className="font-mono text-[0.6875rem] leading-none tracking-[0.16em] uppercase text-sr-txt-dim">
                    Anterior
                  </small>
                  <b className="font-mono text-[0.8125rem] leading-none tracking-[0.1em] uppercase">
                    {prevCh.dom} · {prevCh.name}
                  </b>
                </Link>
              ) : (
                <span />
              )}
              <span className="font-mono text-[0.6875rem] leading-none tracking-[0.12em] text-sr-txt-dim">
                {String(gi + 1).padStart(2, "0")} / {String(chapters.length).padStart(2, "0")}
              </span>
              {nextCh ? (
                <Link
                  href={chapterHref(nextCh)}
                  scroll={false}
                  onClick={onLink(nextCh, null)}
                  className={cn(
                    "grid gap-[0.4375rem] text-right no-underline bg-sr-panel border border-solid border-sr-line text-sr-txt cursor-pointer py-[0.875rem] px-5 min-w-0 flex-1 sm:flex-none sm:min-w-[11.875rem] transition-[border-color,background] duration-[140ms] hover:border-sr-accent hover:bg-sr-panel-2",
                    SR_FOCUS_RING,
                  )}
                >
                  <small className="font-mono text-[0.6875rem] leading-none tracking-[0.16em] uppercase text-sr-txt-dim text-right">
                    Siguiente
                  </small>
                  <b className="font-mono text-[0.8125rem] leading-none tracking-[0.1em] uppercase">
                    {nextCh.dom} · {nextCh.name}
                  </b>
                </Link>
              ) : (
                <span />
              )}
            </div>
          </div>
        </div>
        </main>
      </div>
    </div>
  )
}

function SearchGlyph() {
  return <Icon name="search" size={14} />
}
