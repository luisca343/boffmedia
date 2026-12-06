"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Sample, Section } from "../showcase-shared"
import { CAPTION, Icon } from "@boffmedia/ui"
import { MhModes } from "@boffmedia/tools-mhwilds/ui/mh-kit"
import { MH_VARS } from "@boffmedia/tools-mhwilds/ui/mh-helpers"
import { MhFavStar, MhToolTabs } from "@/components/boffmedia/ui/mh-shell"
import { MHDB } from "./mh-db-demo"

const MONSTER = { name: "Rathalos", title: "Rey de los cielos" }

const MODE_OPTIONS = [{ value: "a", label: "Resumen" }]

export function MhShellChapter() {
  const weapon = MHDB.weapon(1006)
  const [mode, setMode] = React.useState("guided")
  return (
    <div style={MH_VARS}>
      <Section
        id="mhshellnav"
        kicker="Monster Hunter"
        title="Chasis unificado"
        states={[
          { state: "interactive", children: <MhModes aria-label="Modo de vista" options={MODE_OPTIONS} value="" onChange={() => {}} /> },
          { state: "selected", children: <MhModes aria-label="Modo de vista" options={MODE_OPTIONS} value="a" onChange={() => {}} /> },
        ]}
        lead={
          <>
            Todas las herramientas de MH Wilds comparten un mismo chasis: una barra de <strong>tabs persistente</strong> (<code>&lt;MhToolTabs&gt;</code>) para saltar entre Bestiario, Armas, Armadura, Planner, Caza y Daño sin volver al hub, más un cajón de <strong>favoritos globales</strong> siempre accesible.
          </>
        }
      >
        <Sample title="Barra de tabs" code="<MhToolTabs active onOpenFavs>" col note="La herramienta activa se marca con el acento esmeralda del juego; el contador de favoritos aparece cuando hay elementos guardados.">
          <div className="w-full overflow-hidden border border-solid border-line">
            <MhToolTabs go={() => {}} active="armas" onOpenFavs={() => {}} />
          </div>
        </Sample>
        <Sample title="Modos de vista" code="<MhModes options value onChange>" note="Control segmentado discreto para cambiar la vista dentro de una herramienta; el modo activo lleva el tono del juego.">
          <MhModes aria-label="Modo de vista" options={[{ value: "guided", label: "Guiado" }, { value: "analyst", label: "Analista" }]} value={mode} onChange={setMode} />
        </Sample>
        <Sample title="Estrella de favorito" code="<MhFavStar type id label>" note="Un único almacén reúne armas, conjuntos, monstruos y builds; la Lista de caza y el cajón de favoritos leen de él.">
          <MhFavStar type="weapon" id="demo-w" label="Demo" meta="R7" defaultOn />
          <MhFavStar type="monster" id="demo-m" label="Demo" />
          <MhFavStar type="armorSet" id="demo-s" label="Demo" />
        </Sample>
      </Section>

      <Section id="mhshelldmg" kicker="Monster Hunter" title="Laboratorio de daño" states={{ none: "maqueta" }} lead={<>El Laboratorio cruza un arma con la tabla de hitzones de un monstruo. Cada parte muestra el índice de daño físico + elemental con la mejor resaltada.</>}>
        <Sample title="Selector arma × monstruo" code=".mh-dmgsel" col>
          <div className="flex w-full flex-wrap items-stretch gap-3">
            <div className="flex flex-1 basis-[18.75rem] cursor-pointer items-center gap-3 border border-solid border-line bg-panel px-[0.875rem] py-3 text-left transition-[border-color,background] duration-fast cut-corner cut-corner-edge corner-12 hover:[--cut-line:var(--line-2)] [--cut-line:var(--line)] hover:border-line-2 hover:bg-panel-2">
              <span className="grid h-11 w-11 flex-none place-items-center border border-solid border-[color:var(--mh-line)] bg-[var(--mh-soft)] text-[color:var(--mh-bright)]">
                <Icon name="sword" size={22} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={cn(CAPTION, "text-txt-dim")}>Arma</span>
                <span className="truncate font-display text-18/[1.1] font-extrabold italic uppercase">{weapon.name}</span>
                <span className="truncate font-mono text-10/[1.3] font-medium text-txt-muted">
                  {weapon.typeLabel} · Atk {weapon.attack}
                </span>
              </span>
              <Icon name="edit" size={16} className="flex-none text-txt-dim" />
            </div>
            <span className="flex-none self-center font-mono text-11/none font-bold uppercase tracking-caps text-txt-dim">contra</span>
            <div className="flex flex-1 basis-[18.75rem] cursor-pointer items-center gap-3 border border-solid border-line bg-panel px-[0.875rem] py-3 text-left transition-[border-color,background] duration-fast cut-corner cut-corner-edge corner-12 hover:[--cut-line:var(--line-2)] [--cut-line:var(--line)] hover:border-line-2 hover:bg-panel-2">
              <span className="grid h-11 w-11 flex-none place-items-center border border-solid border-bad bg-bad-soft text-bad">
                <Icon name="skull" size={22} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={cn(CAPTION, "text-txt-dim")}>Monstruo</span>
                <span className="truncate font-display text-18/[1.1] font-extrabold italic uppercase">{MONSTER.name}</span>
                <span className="truncate font-mono text-10/[1.3] font-medium text-txt-muted">{MONSTER.title}</span>
              </span>
              <Icon name="edit" size={16} className="flex-none text-txt-dim" />
            </div>
          </div>
        </Sample>
        <Sample title="Fila de daño por parte" code=".mh-dmg__row" col>
          <div className="flex w-full max-w-[28.75rem] flex-col gap-[0.4375rem]">
            <div className="border border-solid border-[color:var(--mh-line)] bg-[var(--mh-soft)] px-3 py-2.5">
              <div className="mb-[0.4375rem] flex items-center justify-between gap-2.5">
                <span className="inline-flex items-center gap-1.5 font-body text-13/[1.2] font-semibold">
                  <Icon name="star" size={12} className="text-[color:var(--mh-bright)]" />
                  Cabeza
                </span>
                <span className="font-display text-18/none font-extrabold italic">20.7</span>
              </div>
              <div className="flex h-[0.5625rem] overflow-hidden border border-solid border-line bg-base-deep">
                <span className="h-full bg-warn" style={{ width: "72%" }} />
                <span className="h-full bg-[color:var(--info)]" style={{ width: "18%" }} />
              </div>
              <div className="mt-[0.4375rem] flex flex-wrap gap-[0.875rem] font-mono text-11/none font-semibold text-txt-muted [&_i]:not-italic [&_i]:text-txt-dim">
                <span>
                  Fís 16.2 <i>(65%)</i>
                </span>
                <span className="text-[color:var(--info)]">Elem 4.5</span>
              </div>
            </div>
            <div className="border border-solid border-line bg-base-2 px-3 py-2.5">
              <div className="mb-[0.4375rem] flex items-center justify-between gap-2.5">
                <span className="inline-flex items-center gap-1.5 font-body text-13/[1.2] font-semibold">Cuello</span>
                <span className="font-display text-18/none font-extrabold italic">13.1</span>
              </div>
              <div className="flex h-[0.5625rem] overflow-hidden border border-solid border-line bg-base-deep">
                <span className="h-full bg-warn" style={{ width: "48%" }} />
                <span className="h-full bg-[color:var(--info)]" style={{ width: "12%" }} />
              </div>
              <div className="mt-[0.4375rem] flex flex-wrap gap-[0.875rem] font-mono text-11/none font-semibold text-txt-muted [&_i]:not-italic [&_i]:text-txt-dim">
                <span>
                  Fís 10.8 <i>(50%)</i>
                </span>
                <span className="text-[color:var(--info)]">Elem 2.3</span>
              </div>
            </div>
          </div>
        </Sample>
      </Section>

      <Section id="mhshellhunt" kicker="Monster Hunter" title="Lista de caza" states={{ none: "solo-lectura" }} lead={<>La Caza agrupa por monstruo los materiales que faltan para tus objetivos (builds guardadas + favoritos), con casillas de progreso sincronizadas con el Planner.</>}>
        <Sample title="Tarjeta de caza" code=".mh-huntcard" col>
          <div className="w-full max-w-[28.75rem] border border-solid border-line bg-panel cut-corner cut-corner-edge corner-12">
            <div className="flex items-center gap-[0.6875rem] border-b border-solid border-line px-[0.875rem] py-3">
              <span className="grid h-[2.125rem] w-[2.125rem] flex-none place-items-center border border-solid border-bad bg-bad-soft text-bad">
                <Icon name="skull" size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-16/none font-extrabold italic uppercase text-txt">Rathalos</div>
                <div className="mt-[3px] flex items-center gap-1.5 font-mono text-11/[1.2] font-medium text-txt-muted">3 pendientes de 4</div>
              </div>
              <span className="inline-flex items-center gap-1.5 border border-solid border-line bg-panel-2 px-2 py-1 font-mono text-10/none font-semibold uppercase text-txt-dim">
                <Icon name="crosshair" size={11} />
                Daño
              </span>
            </div>
            <div className="flex flex-col gap-1 px-[0.875rem] py-3">
              {[
                ["Escama de Rathalos", "R5", "var(--rar5)", "×4"],
                ["Rubí de fuego", "R7", "var(--rar7)", "×1"],
              ].map(([name, rar, col, qty]) => (
                <div key={name} className="flex items-center gap-2.5 py-1">
                  <span className="h-3 w-3 flex-none rotate-45 border-2 border-solid" style={{ borderColor: col }} />
                  <span className="flex-1 font-body text-13 text-txt">
                    {name} <span className="ml-1 font-mono text-10 text-txt-dim">{rar}</span>
                  </span>
                  <span className="font-mono text-12 font-bold text-txt-muted">{qty}</span>
                </div>
              ))}
            </div>
          </div>
        </Sample>
      </Section>
    </div>
  )
}
