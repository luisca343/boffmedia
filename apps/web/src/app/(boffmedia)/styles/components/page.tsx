"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { CAPTION, CAPTION_11, Icon, Kbd, LeadBar, ToastStack } from "@boffmedia/ui"
import { CHAPTERS, DOMAINS } from "./showcase-data"
import { DISPLAY, DISPLAY_EM, MONO_LABEL, norm, sideLink } from "./showcase-shared"
import { firstSectionId, sectionHref, useShowcaseNav } from "./showcase-nav"
import { BasesChapter } from "./_chapters/BasesChapter"
import { PrimitivasChapter } from "./_chapters/PrimitivasChapter"
import { PatronesChapter } from "./_chapters/PatronesChapter"
import { MovimientoChapter } from "./_chapters/MovimientoChapter"
import { HubChapter } from "./_chapters/HubChapter"
import { DatosChapter } from "./_chapters/DatosChapter"
import { JuegosChapter } from "./_chapters/JuegosChapter"
import { TorneosChapter } from "./_chapters/TorneosChapter"
import { PerfilChapter } from "./_chapters/PerfilChapter"
import { AdminChapter } from "./_chapters/AdminChapter"
import { ComunidadChapter } from "./_chapters/ComunidadChapter"
import { SorteosChapter } from "./_chapters/SorteosChapter"
import { CalendarioChapter } from "./_chapters/CalendarioChapter"
import { ArmeriaMhChapter } from "./_chapters/ArmeriaMhChapter"
import { MhShellChapter } from "./_chapters/MhShellChapter"
import { SchematicChapter } from "./_chapters/SchematicChapter"
import { MewgenicsChapter } from "./_chapters/MewgenicsChapter"
import { SorteoRapidoChapter } from "./_chapters/SorteoRapidoChapter"
import { BattlesimChapter } from "./_chapters/BattlesimChapter"
import { TcgPocketChapter } from "./_chapters/TcgPocketChapter"
import { WonderMailChapter } from "./_chapters/WonderMailChapter"
import { PlanificadorMhChapter } from "./_chapters/PlanificadorMhChapter"
import { BestiarioChapter } from "./_chapters/BestiarioChapter"
import { KeysChapter } from "./_chapters/KeysChapter"
import { CatalogoChapter } from "./_chapters/CatalogoChapter"
import { CalculadoraChapter } from "./_chapters/CalculadoraChapter"
import { LegalChapter } from "./_chapters/LegalChapter"

const CHAPTER_VIEWS: Record<string, React.ComponentType> = {
  Bases: BasesChapter,
  Primitivas: PrimitivasChapter,
  Patrones: PatronesChapter,
  Movimiento: MovimientoChapter,
  "Hub de herramientas": HubChapter,
  "Datos en vivo": DatosChapter,
  "Juegos y Eventos": JuegosChapter,
  Torneos: TorneosChapter,
  Perfil: PerfilChapter,
  Admin: AdminChapter,
  Comunidad: ComunidadChapter,
  Sorteos: SorteosChapter,
  Calendario: CalendarioChapter,
  "Sorteo rápido": SorteoRapidoChapter,
  Battlesim: BattlesimChapter,
  "TCG Pocket": TcgPocketChapter,
  "Wonder Mail": WonderMailChapter,
  Planificador: PlanificadorMhChapter,
  Bestiario: BestiarioChapter,
  "Herramientas MH": MhShellChapter,
  Armería: ArmeriaMhChapter,
  "Schematic Compat": SchematicChapter,
  Mewgenics: MewgenicsChapter,
  Catálogo: CatalogoChapter,
  "Claves de Steam": KeysChapter,
  Calculadora: CalculadoraChapter,
  Legal: LegalChapter,
}

export default function ComponentsShowcase() {
  const [grpName, setGrpName] = React.useState(CHAPTERS[0].name)
  const [q, setQ] = React.useState("")
  const [openDoms, setOpenDoms] = React.useState<Set<string>>(new Set(["Sistema"]))
  const findRef = React.useRef<HTMLInputElement>(null)

  const chapters = CHAPTERS
  const gi = chapters.findIndex((g) => g.name === grpName)
  const chapter = chapters[gi]
  const ActiveView = CHAPTER_VIEWS[chapter.name]

  // Hash routing, scroll spy and the chapter switch live in useShowcaseNav: a `#section` hash wins
  // over the persisted chapter, every index entry is a real link, Back/Forward work.
  const { active, announcement, navigate, onAnchorClick } = useShowcaseNav({ chapters, chapter: grpName, setChapter: setGrpName })

  // open the domain of the current chapter
  React.useEffect(() => {
    setOpenDoms((s) => (s.has(chapter.dom) ? s : new Set([...s, chapter.dom])))
  }, [chapter.dom])

  // "/" focuses search
  React.useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const tag = (document.activeElement && document.activeElement.tagName) || ""
      const t = document.activeElement
      if (e.ctrlKey || e.metaKey || e.altKey || (t instanceof HTMLElement && t.isContentEditable)) return
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
        e.preventDefault()
        findRef.current?.focus()
      }
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
  }, [])

  const hits = q.trim()
    ? (() => {
        const nq = norm(q.trim())
        const out: { id: string; label: string; grp: string; dom: string }[] = []
        chapters.forEach((g) =>
          g.sections.forEach((s) => {
            if (norm(s.label).includes(nq) || norm(g.name).includes(nq) || norm(g.dom).includes(nq))
              out.push({ id: s.id, label: s.label, grp: g.name, dom: g.dom })
          }),
        )
        return out
      })()
    : null

  // A plain click on a hit clears the search; ctrl / middle click opens a tab and leaves it alone.
  const clearOnPlainClick = (e: React.MouseEvent) => {
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setQ("")
  }

  const toggleDom = (name: string) =>
    setOpenDoms((s) => {
      const n = new Set(s)
      if (n.has(name)) n.delete(name)
      else n.add(name)
      return n
    })

  const totalSections = chapters.reduce((n, g) => n + g.sections.length, 0)
  const prev = gi > 0 ? chapters[gi - 1] : null
  const next = gi < chapters.length - 1 ? chapters[gi + 1] : null

  return (
    <main className="wrap" onClick={onAnchorClick}>
        <div className="pt-[2.125rem]">
          <h1 className={cn(DISPLAY, DISPLAY_EM, "text-[clamp(2.5rem,11vw,4.5rem)]/[0.92] mb-[0.625rem] break-words")}>
            Componentes de <em>Boffmedia</em>
          </h1>
          <p className="text-txt-muted max-w-[68ch]">
            Gráfica de retransmisión aplicada a producto: cortes diagonales, datos en mono, naranja de marca como señal en directo. Aquí están los
            componentes reales del kit, más maquetas marcadas como tales.
          </p>
          <p className={cn(MONO_LABEL, "mt-3 text-txt-dim normal-case")}>
            {DOMAINS.length} ámbitos · {chapters.length} capítulos · {totalSections} secciones — navega por ámbito o pulsa <Kbd>/</Kbd> para buscar
          </p>
        </div>

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>

        <div id="sc3-top" className="grid grid-cols-1 lg:grid-cols-[14.375rem_1fr] gap-8 lg:gap-12 items-start pt-10">
          {/* ── index ── */}
          <nav
            aria-label="Índice de componentes"
            className="lg:sticky lg:top-[6.625rem] max-h-[48vh] lg:max-h-[calc(100dvh_-_7.875rem)] overflow-hidden flex flex-col"
          >
            <div className="flex-none flex items-center gap-[0.5625rem] border border-solid border-line bg-panel py-[0.625rem] px-3 mb-3 text-txt-dim transition-[border-color] duration-fast focus-within:border-accent focus-within:text-txt-muted">
              <Icon name="search" size={14} />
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
                    navigate(hits[0].id, { push: true, focus: true })
                    setQ("")
                  }
                }}
                className="flex-1 min-w-0 bg-transparent border-0 outline-0 text-txt font-mono text-12 leading-[1.2] tracking-display placeholder:text-txt-dim"
              />
              {q ? (
                <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQ("")} className="bg-transparent border-0 cursor-pointer text-txt-muted text-11 px-1 py-[2px] hover:text-txt focus-ring">
                  ✕
                </button>
              ) : (
                <Kbd>/</Kbd>
              )}
            </div>

            <div className="overflow-y-auto overscroll-contain grid content-start gap-[2px] min-h-0">
              {hits ? (
                hits.length ? (
                  hits.map((h) => (
                    <a
                      key={h.id}
                      href={sectionHref(h.id)}
                      onClick={clearOnPlainClick}
                      className={cn(sideLink, "grid gap-[0.3125rem] text-txt-muted normal-case tracking-display leading-[1.2] hover:text-txt hover:bg-panel")}
                    >
                      {h.label}
                      <span className={cn(CAPTION, "text-txt-dim")}>
                        {h.dom} · {h.grp}
                      </span>
                    </a>
                  ))
                ) : (
                  <span className="py-3 px-[0.875rem] font-mono text-11 leading-[1.6] text-txt-dim">Sin resultados para «{q.trim()}»</span>
                )
              ) : (
                DOMAINS.map((d) => {
                  const dOpen = openDoms.has(d.name)
                  const dCur = d.chapters.some((g) => g.name === grpName)
                  return (
                    <div key={d.name} className="grid gap-[2px] mt-[0.875rem] first:mt-0">
                      <button
                        type="button"
                        aria-expanded={dOpen}
                        onClick={() => toggleDom(d.name)}
                        className={cn(
                          CAPTION,
                          "flex items-center gap-[0.5625rem] w-full text-left bg-transparent border-0 cursor-pointer pt-[0.625rem] pr-[0.875rem] pb-2 pl-px font-bold tracking-spread transition-colors duration-fast focus-inset",
                          dCur ? "text-txt-muted hover:text-txt" : "text-txt-dim hover:text-txt",
                        )}
                      >
                        <span className={cn("flex-none w-[0.4375rem] h-[0.4375rem] rotate-45 transition-colors duration-fast", dOpen ? "bg-accent" : "bg-line-2")} />
                        {d.name}
                        <span className="ml-auto font-medium text-txt-dim tracking-display">{d.chapters.length}</span>
                        <span className={cn("flex-none w-0 h-0 border-l-[4px] border-l-current border-y-[3.5px] border-y-transparent opacity-60 transition-transform duration-fast", dOpen && "rotate-90")} />
                      </button>
                      {dOpen &&
                        d.chapters.map((g) => {
                          const open = g.name === grpName
                          return (
                            <div key={g.name} className="grid gap-[2px]">
                              <a
                                href={sectionHref(firstSectionId(g))}
                                aria-current={open ? "true" : undefined}
                                className={cn(
                                  CAPTION_11,
                                  "relative flex items-center gap-[0.5625rem] w-full text-left border-l border-solid border-line no-underline cursor-pointer py-[0.625rem] px-[0.875rem] font-bold tracking-caps-wide transition-[color,border-color,background] duration-fast focus-inset",
                                  open ? "text-txt bg-panel" : "text-txt-muted hover:text-txt hover:bg-panel",
                                )}
                              >
                                {open && <LeadBar />}
                                <span className={cn("flex-none w-0 h-0 border-l-[4px] border-l-current border-y-[3.5px] border-y-transparent opacity-60 transition-transform duration-fast", open && "rotate-90")} />
                                {g.name}
                                <span className={cn(CAPTION, "ml-auto font-medium text-txt-dim")}>{g.sections.length}</span>
                              </a>
                              {open &&
                                g.sections.map((s) => {
                                  const cur = active === s.id
                                  return (
                                    <a
                                      key={s.id}
                                      href={sectionHref(s.id)}
                                      aria-current={cur ? "location" : undefined}
                                      className={cn(sideLink, "pl-[1.6875rem]", cur ? "text-txt bg-panel" : "text-txt-muted hover:text-txt hover:bg-panel")}
                                    >
                                      {cur && <LeadBar />}
                                      {s.label}
                                    </a>
                                  )
                                })}
                            </div>
                          )
                        })}
                    </div>
                  )
                })
              )}
            </div>
          </nav>

          {/* ── main ── */}
          <div data-sc3-catalog className="min-w-0 pb-[5.625rem]">
            <ActiveView />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-solid border-line pt-6">
              {prev ? (
                <a
                  href={sectionHref(firstSectionId(prev))}
                  className="grid gap-[0.4375rem] text-left bg-panel border border-solid border-line text-txt no-underline cursor-pointer py-[0.875rem] px-5 min-w-0 flex-1 sm:flex-none sm:min-w-[11.875rem] transition-[border-color,background] duration-fast hover:border-accent hover:bg-panel-2 focus-inset"
                >
                  <small className={cn(CAPTION, "text-txt-dim")}>Anterior</small>
                  <b className="font-mono text-13 leading-none tracking-caps uppercase">{prev.name}</b>
                </a>
              ) : (
                <span />
              )}
              <span className={cn(CAPTION_11, "tracking-caps-wide text-txt-dim")}>
                {String(gi + 1).padStart(2, "0")} / {String(chapters.length).padStart(2, "0")}
              </span>
              {next ? (
                <a
                  href={sectionHref(firstSectionId(next))}
                  className="grid gap-[0.4375rem] text-right bg-panel border border-solid border-line text-txt no-underline cursor-pointer py-[0.875rem] px-5 min-w-0 flex-1 sm:flex-none sm:min-w-[11.875rem] transition-[border-color,background] duration-fast hover:border-accent hover:bg-panel-2 focus-inset"
                >
                  <small className={cn(CAPTION, "text-txt-dim text-right")}>Siguiente</small>
                  <b className="font-mono text-13 leading-none tracking-caps uppercase">{next.name}</b>
                </a>
              ) : (
                <span />
              )}
            </div>
          </div>
        </div>

        <ToastStack />
    </main>
  )
}
