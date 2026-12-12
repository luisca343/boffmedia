"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { usePcSection } from "../_hooks/usePcSection"
import { MAX_COMPARE, usePcUi } from "../_stores/pcUiStore"
import { boxName } from "../_utils/boxMeta"
import { TOTAL_BOXES } from "../_utils/constants"
import { SMART_VIEWS } from "../_utils/smartViews"
import { Button, Icon, Kbd, Overlay, toast, type IconName } from "./ui"

interface Command {
  id: string
  label: string
  icon: IconName
  /** Extra words the fuzzy match should hit — synonyms the label does not carry. */
  kw: string
  run: () => void
}

export interface CommandPaletteProps {
  onClose: () => void
  onOpenFilters: () => void
  onOpenOverview: () => void
  onOpenShare: () => void
  onOpenViewer: () => void
  onOpenTeams: () => void
  onOpenHelp: () => void
  onUndo: () => void
}

export function CommandPalette({
  onClose,
  onOpenFilters,
  onOpenOverview,
  onOpenShare,
  onOpenViewer,
  onOpenTeams,
  onOpenHelp,
  onUndo,
}: CommandPaletteProps) {
  const t = useTranslations("pc")
  const { go } = usePcSection()
  const lastUndo = usePcUi((s) => s.undo[s.undo.length - 1])
  const tileMarks = usePcUi((s) => s.tileMarks)
  const setTileMarks = usePcUi((s) => s.setTileMarks)
  const setCompare = usePcUi((s) => s.setCompare)
  const toggleDual = usePcUi((s) => s.toggleDual)
  const sound = usePcUi((s) => s.sound)
  const setSound = usePcUi((s) => s.setSound)
  const applyView = usePcUi((s) => s.applyView)
  const setActiveBox = usePcUi((s) => s.setActiveBox)
  const boxMeta = usePcUi((s) => s.boxMeta)

  const [q, setQ] = useState("")
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [
      {
        id: "undo",
        label: lastUndo ? t("tools.undo", { name: lastUndo.label }) : t("tools.nothingToUndo"),
        icon: "undo",
        kw: "deshacer undo revertir",
        run: onUndo,
      },
      { id: "filters", label: t("topbar.filters"), icon: "sliders", kw: "filtro buscar", run: onOpenFilters },
      {
        id: "collection",
        label: t("commands.collection"),
        icon: "list",
        kw: "coleccion todos tabla lista collection",
        run: () => go("coleccion"),
      },
      { id: "overview", label: t("tools.allBoxes"), icon: "grid", kw: "cajas todas overview", run: onOpenOverview },
      {
        id: "livingdex",
        label: t("topbar.livingDex"),
        icon: "book",
        kw: "living dex pokedex huecos completar",
        run: () => go("dex"),
      },
      {
        id: "teams",
        label: t("teams.title"),
        icon: "sword",
        kw: "equipos combate batalla teams",
        run: onOpenTeams,
      },
      {
        id: "compare",
        label: t("commands.compare"),
        icon: "layers",
        kw: "comparar comparacion",
        run: () => {
          const ids = [...usePcUi.getState().selected]
          if (ids.length < 2) {
            toast(t("commands.compareNeeds"), "info")
            return
          }
          setCompare(ids.slice(0, MAX_COMPARE))
          go("comparar")
        },
      },
      {
        id: "dual",
        label: t("tools.dual"),
        icon: "columns",
        kw: "dual dos cajas",
        run: toggleDual,
      },
      {
        id: "share",
        label: t("tools.share"),
        icon: "share",
        kw: "compartir exportar codigo share",
        run: onOpenShare,
      },
      {
        id: "openCode",
        label: t("viewer.open"),
        icon: "arrowR",
        kw: "abrir codigo compartido importar ver open shared code",
        run: onOpenViewer,
      },
      {
        id: "settings",
        label: tileMarks ? t("commands.hideMarks") : t("commands.showMarks"),
        icon: "settings",
        kw: "ajustes configuracion genero objeto casillas",
        run: () => setTileMarks(!tileMarks),
      },
      {
        id: "sound",
        label: sound ? t("topbar.muteSound") : t("topbar.unmuteSound"),
        icon: sound ? "volumeOff" : "volume",
        kw: "sonido audio mute",
        run: () => setSound(!sound),
      },
      { id: "help", label: t("menu.help"), icon: "keyboard", kw: "ayuda atajos teclado help", run: onOpenHelp },
    ]

    for (const v of SMART_VIEWS) {
      list.push({
        id: v.id,
        label: `${t("views.title")}: ${v.nameKey ? t(v.nameKey) : v.name ?? ""}`,
        icon: v.icon as IconName,
        kw: `${t("views.title")} ${v.nameKey ? t(v.nameKey) : v.name ?? ""}`,
        run: () => {
          applyView(v)
          go("coleccion")
        },
      })
    }

    for (let i = 0; i < TOTAL_BOXES; i++) {
      const name = boxName(boxMeta, i)
      list.push({
        id: `box-${i}`,
        label: `${t("filters.sortFields.box")} ${i + 1} — ${name}`,
        icon: "box",
        kw: `caja ${i + 1} ${name}`,
        run: () => {
          setActiveBox(i)
          go("cajas")
        },
      })
    }

    return list
  }, [
    lastUndo,
    tileMarks,
    sound,
    boxMeta,
    toggleDual,
    setSound,
    setTileMarks,
    setCompare,
    applyView,
    go,
    setActiveBox,
    onUndo,
    onOpenFilters,
      onOpenOverview,
    onOpenShare,
    onOpenViewer,
    onOpenTeams,
    onOpenHelp,
    t,
  ])

  const filtered = useMemo(() => {
    const t = q.toLowerCase().trim()
    if (!t) return commands.slice(0, 8)
    return commands.filter((c) => `${c.label} ${c.kw}`.toLowerCase().includes(t)).slice(0, 9)
  }, [q, commands])

  useEffect(() => {
    setSel(0)
  }, [q])

  const exec = (c: Command | undefined) => {
    if (!c) return
    onClose()
    c.run()
  }

  return (
    <Overlay onClose={onClose} align="top">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("commands.title")}
        onClick={(e) => e.stopPropagation()}
        className="pc-glass w-[35rem] max-w-[94vw] animate-pc-slide-up overflow-hidden rounded-pc-lg font-pc text-pc-fg motion-reduce:animate-none"
      >
        {/* The bare input has no field chrome, so the ring lives on the row. */}
        <div className="flex items-center gap-2.5 border-b border-pc-line px-4 py-3.5 focus-within:shadow-[inset_0_0_0_2px_rgb(var(--pc-accent))]">
          <Icon name="command" size={17} className="text-pc-accent" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault()
                setSel((s) => Math.min(s + 1, filtered.length - 1))
              } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setSel((s) => Math.max(s - 1, 0))
              } else if (e.key === "Enter") {
                e.preventDefault()
                exec(filtered[sel])
              }
            }}
            aria-label={t("topbar.commands")}
            placeholder={t("topbar.commands")}
            className="flex-1 border-none bg-transparent p-0 text-[0.9375rem] text-pc-fg outline-none placeholder:text-pc-fg-subtle"
          />
          <Kbd>ESC</Kbd>
        </div>

        <div className="max-h-[22.5rem] overflow-auto p-[0.4375rem]">
          {filtered.length === 0 && (
            <p className="p-6 text-center text-[0.8125rem] text-pc-fg-subtle">{t("commands.empty")}</p>
          )}
          {filtered.map((c, i) => (
            <Button
              key={c.id}
              variant="ghost"
              active={i === sel}
              activeClass="border-transparent bg-pc-accent/[.16] text-pc-fg"
              onClick={() => exec(c)}
              onMouseEnter={() => setSel(i)}
              className="w-full justify-start gap-[0.6875rem] !font-medium"
            >
              <Icon name={c.icon} size={15} className={i === sel ? "text-pc-accent" : "text-pc-fg-subtle"} />
              <span className="min-w-0 flex-1 truncate text-left">{c.label}</span>
              {i === sel && <Icon name="arrowR" size={14} className="text-pc-accent" />}
            </Button>
          ))}
        </div>
      </div>
    </Overlay>
  )
}
