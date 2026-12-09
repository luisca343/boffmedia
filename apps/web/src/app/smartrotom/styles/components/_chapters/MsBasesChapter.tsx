"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { MONO_LABEL, Sample, Section, Swatches } from "../showcase-shared"

// El tablón es un sistema de MATERIALES antes que de colores: corcho y madera
// (el fondo), pergamino (la superficie), tinta (el texto), oro (el realce) y
// cera (el estado). Cada rampa existe para uno de esos materiales.
const PAPER = [
  ["bg-ms-paper-1", "Pergamino 1"],
  ["bg-ms-paper-2", "Pergamino 2"],
  ["bg-ms-paper-3", "Pergamino 3"],
  ["bg-ms-paper-edge", "Borde"],
] as const

const INK = [
  ["bg-ms-ink-1", "Tinta 1"],
  ["bg-ms-ink-2", "Tinta 2"],
  ["bg-ms-ink-3", "Tinta 3"],
] as const

const GOLD = [
  ["bg-ms-gold-1", "Oro 1"],
  ["bg-ms-gold-2", "Oro 2"],
  ["bg-ms-gold-3", "Oro 3"],
  ["bg-ms-gold-4", "Oro 4"],
] as const

// Los cinco sellos de cera. Nunca se arma la clase a partir del estado: se leen
// de un mapa de clases literales o como fill de un SVG.
const SEALS = [
  ["bg-ms-seal-active", "Vigente"],
  ["bg-ms-seal-available", "Disponible"],
  ["bg-ms-seal-completed", "Completada"],
  ["bg-ms-seal-failed", "Fallida"],
  ["bg-ms-seal-locked", "Sellada"],
] as const

export function MsBasesChapter() {
  return (
    <>
      <Section id="ms-color" kicker="Misiones · ms-*" title="Color" lead="Una sola paleta —«Pergamino»—, en modo oscuro siempre. Misiones ignora el selector de tema, como Pokédex y Arcade: el tablón de una taberna no tiene modo claro.">
        <Sample app="ms" title="Pergamino" code="bg-ms-paper-*" canvas={false}>
          <Swatches tokens={PAPER} />
        </Sample>
        <Sample app="ms" title="Tinta" code="text-ms-ink-*" canvas={false}>
          <Swatches tokens={INK} />
        </Sample>
        <Sample app="ms" title="Oro" code="text-ms-gold-*" canvas={false}>
          <Swatches tokens={GOLD} />
        </Sample>
        <Sample
          app="ms"
          title="Cera — el estado de un encargo"
          code="SEAL_WAX / SEAL_INK"
          note="El color del sello es dato, no clase: se aplica como fill de SVG o desde un mapa de clases literales. Una clase armada a partir del estado nunca llegaría a compilarse."
          canvas={false}
        >
          <Swatches tokens={SEALS} />
        </Sample>
      </Section>

      <Section id="ms-tipografia" kicker="Misiones · ms-*" title="Tipografía" lead="Seis caras, todas con serifa o manuscritas: el tablón no tiene una sola letra de palo seco.">
        <Sample app="ms" title="Display · Cinzel Decorative" code="font-ms-display" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <div className="font-ms-display text-[2.125rem] leading-tight text-ms-ink-1">El Tablón</div>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Títulos, nombres de misión, cifras heráldicas</div>
          </div>
        </Sample>
        <Sample app="ms" title="Cuerpo · EB Garamond" code="font-ms" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <p className="max-w-[52ch] font-ms text-base leading-[1.7] text-ms-ink-1">
              Usa las Poké Ball que te dio el Prof. Oak para capturar a un Pokémon salvaje. Cruza al norte hacia la Ruta 1
              y debilita al objetivo antes de lanzar.
            </p>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Texto largo — el manuscrito</div>
          </div>
        </Sample>
        <Sample app="ms" title="Versalitas · IM Fell English SC" code="font-ms-uppercase" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <div className="font-ms-uppercase text-[0.8125rem] uppercase tracking-[.16em] text-ms-ink-2">
              Recompensa · Objetivos · Vigente
            </div>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Todas las etiquetas del sistema</div>
          </div>
        </Sample>
        <Sample app="ms" title="Cifras · IM Fell DW Pica" code="font-ms-mono" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <div className="font-ms-mono text-lg text-ms-ink-1">2/5 · ×3 · Nv. 12</div>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Progreso y cantidades</div>
          </div>
        </Sample>
        <Sample app="ms" title="Mano · Caveat" code="font-ms-script · .ms-hand-note" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <p className="ms-hand-note">¡No olvides la Súper Poción!</p>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Las notas que el NPC deja en el margen</div>
          </div>
        </Sample>
        <Sample app="ms" title="Memorándum · Special Elite" code="font-ms-typed · .ms-typed" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <p className="ms-typed">No hay encargos clavados en el tablón.</p>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Avisos y notas mecanografiadas</div>
          </div>
        </Sample>
        <Sample app="ms" title="Rótulo · Cinzel" code="font-ms-sign" col>
          <div className="ms-paper flex w-full flex-col gap-2 p-4">
            <div className="font-ms-sign text-xl font-semibold text-ms-ink-1">La Trama</div>
            <div className={cn(MONO_LABEL, "text-ms-ink-3")}>Título grabado de una hoja o un letrero</div>
          </div>
        </Sample>
      </Section>

      <Section
        id="ms-materiales"
        kicker="Misiones · ms-*"
        title="Materiales"
        lead="Las texturas son clases de componente, porque son imágenes y degradados apilados que las utilidades no saben expresar. Todo lo demás son utilidades sobre el JSX."
      >
        <Sample app="ms" title="Pergamino" code=".ms-paper" note="pergamino.png bajo un tinte claro. Es la superficie de toda tarjeta.">
          <div className="ms-paper h-[7.5rem] w-[13.75rem]" />
        </Sample>
        <Sample app="ms" title="Corcho y madera" code=".ms-cork · .ms-wood" note="El corcho lleva el farol: un resplandor cálido que se mece en la esquina." canvas={false}>
          <div className="ms-cork h-[7.5rem] w-[13.75rem]" />
          <div className="ms-wood h-[7.5rem] w-[13.75rem]" />
        </Sample>
        <Sample app="ms" title="Marco del tablón" code=".ms-board-frame > .ms-cork" note="La madera envuelve el corcho, igual que en el tablón real." canvas={false}>
          <div className="ms-board-frame h-[9.5rem] w-[19rem]">
            <div className="ms-cork h-full w-full" />
          </div>
        </Sample>
      </Section>
    </>
  )
}
