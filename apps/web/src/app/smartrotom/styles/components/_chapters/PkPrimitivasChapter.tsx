"use client"

import * as React from "react"
import { BookOpenIcon, MapIcon } from "@boffmedia/ui"
import { Sample, Section } from "../showcase-shared"
import { PokeballIcon, StatusPill, TypeChip, TypeChips, TypeGlyph, useTypeLabel } from "../../../pokedex/_components/ui"
import { MetaStat, PageHead } from "../../../pokedex/_components/PageHead"
import { SecondaryPageHeader } from "../../../pokedex/_components/SecondaryPageHeader"
import { ALL_TYPES } from "../../../pokedex/_utils/typeColors"
import { TYPE_BADGE_TOKENS, badgeContrast } from "../../../pokedex/_utils/typeBadge"
import { STATUS_META, type DexStatus } from "../../../pokedex/_utils/dexMeta"

const STATUSES = Object.keys(STATUS_META) as DexStatus[]
const CATEGORIES = ["physical", "special", "status"]

const PAIRS: [string, string][] = [
  ["fire", "flying"],
  ["water", "ground"],
  ["ghost", "dark"],
  ["bug", "steel"],
  ["dragon", "fairy"],
]

const MOVE_ROWS = [
  { name: "Lanzallamas", type: "fire", cat: "special", power: 90 },
  { name: "Terremoto", type: "ground", cat: "physical", power: 100 },
  { name: "Bola Sombra", type: "ghost", cat: "special", power: 80 },
  { name: "Danza Dragón", type: "dragon", cat: "status", power: "—" },
]

const SEARCH_ROWS = [
  { dex: 6, name: "Charizard", types: ["fire", "flying"] },
  { dex: 94, name: "Gengar", types: ["ghost", "poison"] },
  { dex: 448, name: "Lucario", types: ["fighting", "steel"] },
]

const fmt = (n: number) => n.toFixed(1).replace(".", ",")

/** One type with its tokens and the three contrast ratios the badge guarantees. */
function ContrastRow({ type }: { type: string }) {
  const label = useTypeLabel()(type)
  const c = badgeContrast(type)
  const tk = TYPE_BADGE_TOKENS[type]
  if (!c || !tk) return null
  return (
    <div className="flex items-center gap-3 border-b border-white/[0.05] py-2">
      <span className="w-[7.5rem] flex-none">
        <TypeChip type={type} />
      </span>
      <code className="hidden font-pk-mono text-[0.625rem] uppercase text-pk-surface-500 2xl:inline">{tk.solid}</code>
      <span
        className="ml-auto whitespace-nowrap font-pk-mono text-[0.625rem] tabular-nums text-pk-surface-400"
        title={`${label}: etiqueta ${fmt(c.label)}:1 · glifo ${fmt(c.glyph)}:1 · borde ${fmt(c.rim)}:1`}
      >
        {fmt(c.label)} · {fmt(c.glyph)} · {fmt(c.rim)}
      </span>
    </div>
  )
}

export function PkPrimitivasChapter() {
  return (
    <>
      <Section
        id="pk-tipos"
        kicker="Pokédex"
        title="Tipos"
        lead="El tipo es la señal más repetida de la Pokédex, así que se tiene que leer de un vistazo y de tres maneras a la vez: un bloque de color sólido con el glifo, y un cuerpo oscuro teñido del tipo con la etiqueta traducida. Si falla el color, quedan el glifo y la palabra."
      >
        <Sample
          title="Los 18 tipos"
          code="<TypeChip type>"
          app="pk"
          note="Colores DERIVADOS de `TYPE_COLORS` en `_utils/typeBadge.ts`: el contraste se calcula, no se elige a ojo. Etiqueta sobre cuerpo ≥ 11:1, glifo sobre bloque ≥ 4,4:1 y el borde ≥ 3:1 contra el panel más claro — por eso Siniestro y Fantasma ya no se funden con el fondo."
        >
          <div className="grid w-full grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
            {ALL_TYPES.map((t) => (
              <ContrastRow key={t} type={t} />
            ))}
          </div>
        </Sample>

        <Sample
          title="Tipos dobles"
          code="<TypeChips types={[a, b]}>"
          app="pk"
          col
          note="Un Pokémon de dos tipos es UNA identidad: el par se une en una sola pieza con un filete de 1px entre mitades, en vez de dos etiquetas sueltas que compiten con el resto de la fila."
        >
          {(["sm", "md", "lg"] as const).map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-3">
              <code className="w-6 font-pk-mono text-[0.6875rem] text-pk-surface-500">{size}</code>
              {PAIRS.map((pair) => (
                <TypeChips key={pair.join()} types={pair} size={size} />
              ))}
            </div>
          ))}
        </Sample>

        <Sample
          title="En filas compactas"
          code='size="sm" · showLabel={false}'
          app="pk"
          col
          note="En tablas densas el badge va en `sm` con etiqueta; en resultados de búsqueda y en la cabecera compactada basta con el bloque (glifo + color), que lleva `role=img` y la etiqueta como nombre accesible."
        >
          <div className="w-full divide-y divide-white/[0.06] rounded-lg border border-white/[0.06]">
            {MOVE_ROWS.map((m) => (
              <div
                key={m.name}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto_2.5rem] items-center gap-2 px-3 py-2 text-[0.8125rem] sm:gap-3"
              >
                <span className="truncate font-semibold text-pk-surface-100">{m.name}</span>
                <TypeChip type={m.type} size="sm" />
                <span className="sm:hidden">
                  <TypeChip type={m.cat} size="sm" showLabel={false} />
                </span>
                <span className="hidden sm:inline-flex">
                  <TypeChip type={m.cat} size="sm" />
                </span>
                <span className="text-right font-pk-mono tabular-nums text-pk-surface-300">{m.power}</span>
              </div>
            ))}
          </div>
          <div className="w-full divide-y divide-white/[0.06] rounded-lg border border-white/[0.06]">
            {SEARCH_ROWS.map((r) => (
              <div key={r.name} className="flex items-center gap-3 px-3 py-2 text-[0.8125rem]">
                <span className="w-12 font-pk-mono text-pk-surface-500">#{String(r.dex).padStart(4, "0")}</span>
                <span className="flex-1 text-pk-surface-100">{r.name}</span>
                <TypeChips types={r.types} size="sm" showLabel={false} />
              </div>
            ))}
          </div>
        </Sample>

        <Sample title="En la cabecera de la ficha" code="EntryHeader" app="pk" col>
          <div className="flex w-full items-center gap-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="min-w-0 flex-1">
              <div className="font-pk-mono text-[0.75rem] text-pk-surface-400">N.º 0006</div>
              <div className="font-pk-display text-[1.75rem] font-bold leading-tight text-pk-surface-50">Charizard</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <TypeChips types={["fire", "flying"]} size="md" />
                <StatusPill status="caught" size="md" showDot={false} />
              </div>
            </div>
          </div>
          <div className="flex w-full items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-2">
            <span className="font-pk-mono text-[0.6875rem] text-pk-surface-400">N.º 0006</span>
            <span className="font-pk-display text-[1rem] font-bold text-pk-surface-50">Charizard</span>
            <TypeChips types={["fire", "flying"]} size="sm" showLabel={false} />
            <span className="ml-auto font-pk-mono text-[0.625rem] uppercase text-pk-surface-500">compactada</span>
          </div>
        </Sample>

        <Sample
          title="Sin color"
          code="filter: grayscale(1)"
          app="pk"
          note="La prueba de que el color no es la única pista: en escala de grises cada tipo sigue identificado por su glifo y su palabra."
        >
          <div className="flex flex-wrap gap-2 [filter:grayscale(1)]">
            {ALL_TYPES.map((t) => (
              <TypeChip key={t} type={t} />
            ))}
          </div>
        </Sample>

        <Sample title="Tamaños y piezas" code='size="sm" | "md" | "lg" · showGlyph · showLabel' app="pk" col>
          <div className="flex flex-wrap items-center gap-3">
            <TypeChip type="dragon" size="sm" />
            <TypeChip type="dragon" size="md" />
            <TypeChip type="dragon" size="lg" />
            <span className="mx-1 h-6 w-px bg-white/10" />
            <TypeChip type="water" showLabel={false} />
            <TypeChip type="water" showGlyph={false} />
            <span className="mx-1 h-6 w-px bg-white/10" />
            {(["water", "grass", "psychic"] as const).map((t) => (
              <span key={t} className="text-pk-surface-200">
                <TypeGlyph type={t} size={20} />
              </span>
            ))}
          </div>
          <p className="w-full text-[0.8125rem] leading-[1.6] text-pk-surface-400">
            <b className="font-semibold text-pk-surface-100">TypeGlyph</b> se puede usar suelto: hereda{" "}
            <code className="font-pk-mono text-[0.75rem] text-pk-primary-300">currentColor</code>. Cada glifo es una silueta
            rellena pensada para leerse a 11px.
          </p>
        </Sample>

        <Sample
          title="Categorías de daño"
          code='type="physical" | "special" | "status"'
          app="pk"
          note="Las tres categorías reutilizan el mismo badge, con glifo propio, para que las tablas no cambien de gramática a mitad de fila."
        >
          {CATEGORIES.map((c) => (
            <TypeChip key={c} type={c} />
          ))}
        </Sample>
      </Section>

      <Section
        id="pk-estado"
        kicker="Pokédex"
        title="Estado y pokéball"
        lead="`StatusPill` dice en qué punto de la captura está una entrada; `PokeballIcon` es la marca de la app, un SVG de un solo trazo que hereda el color del contexto."
      >
        <Sample
          title="Estado de la entrada"
          code="<StatusPill status>"
          app="pk"
          note="Los cuatro estados salen de `STATUS_META` (`_utils/dexMeta.ts`): tinta, fondo al 15 % y etiqueta en es-ES. El punto lleva un halo del mismo color. `status` desconocido cae a «Desconocido» en vez de romperse."
        >
          {STATUSES.map((s) => (
            <StatusPill key={s} status={s} />
          ))}
          <span className="mx-1 h-6 w-px bg-white/10" />
          <StatusPill status="caught" size="sm" />
          <StatusPill status="caught" size="md" />
          <StatusPill status="caught" size="lg" />
          <StatusPill status="shiny" showLabel={false} />
        </Sample>

        <Sample title="Pokéball" code="<PokeballIcon size color>" app="pk">
          <span className="text-pk-surface-400">
            <PokeballIcon size={16} />
          </span>
          <span className="text-pk-surface-100">
            <PokeballIcon size={24} />
          </span>
          <PokeballIcon size={32} color="#f97316" />
          <div className="grid h-9 w-9 place-items-center rounded-[10px] bg-gradient-to-br from-pk-primary-400 to-pk-primary-700 shadow-[0_4px_12px_rgba(249,115,22,0.3)]">
            <PokeballIcon size={20} color="white" />
          </div>
        </Sample>
      </Section>

      <Section
        id="pk-cabeceras"
        kicker="Pokédex"
        title="Cabeceras"
        lead="Toda pantalla secundaria abre igual: etiqueta mono con icono, titular Orbitron, una línea de descripción y, a la derecha, las cifras que resumen lo que hay debajo."
      >
        <Sample
          title="Cabecera de pantalla"
          code="<PageHead> · <MetaStat>"
          app="pk"
          note="`icon` es un componente (los de Heroicons entran tal cual: reciben `className`). `meta` es libre — se suele llenar con uno o dos `MetaStat`, que ponen la cifra en Orbitron tabular."
        >
          <div className="w-full">
            <PageHead
              icon={MapIcon}
              eyebrow="Base de datos"
              title="Apariciones"
              desc="Dónde y cuándo aparece cada especie: bioma, franja horaria y rareza."
              meta={
                <>
                  <MetaStat label="Especies" value={905} />
                  <MetaStat label="Biomas" value={48} />
                </>
              }
            />
          </div>
        </Sample>

        <Sample
          title="Cabecera con contador"
          code='meta={<MetaStat label="Entradas" …>}'
          app="pk"
        >
          <div className="w-full">
            <PageHead
              icon={BookOpenIcon}
              eyebrow="Referencia"
              title="Movimientos"
              desc="Potencia, precisión, tipo y efecto de cada movimiento del juego."
              meta={<MetaStat label="Total" value={924} />}
            />
          </div>
        </Sample>

        <Sample
          title="Envoltorio de pantalla secundaria"
          code="<SecondaryPageHeader>"
          app="pk"
          padded={false}
          note="No es una primitiva sino el marco completo: monta `HubSidebar` (la navegación real, con enlaces que salen de la guía de estilos) y una zona principal que hace scroll por dentro. Espera altura completa, así que aquí se le da un contenedor de 460px; la barra sólo aparece a partir de `lg`. `ScreenShell` es su hermano sin cabecera."
        >
          <div className="h-[28.75rem] w-full overflow-hidden">
            <SecondaryPageHeader
              eyebrow="Base de datos"
              title="Biomas"
              description="Los 48 biomas del servidor y las especies que los habitan."
              count={48}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {["Bosque", "Cueva", "Playa"].map((b) => (
                  <div key={b} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <b className="font-pk-display text-sm font-bold text-pk-surface-50">{b}</b>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <TypeChip type="grass" size="sm" />
                      <TypeChip type="bug" size="sm" />
                    </div>
                  </div>
                ))}
              </div>
            </SecondaryPageHeader>
          </div>
        </Sample>
      </Section>
    </>
  )
}
