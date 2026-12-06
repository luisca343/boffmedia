"use client"

import * as React from "react"
import { BookmarkIcon, SearchIcon, Share2 } from "@boffmedia/ui"

import { JobGap, Sample, Section } from "../showcase-shared"
import { chapterHref } from "../showcase-data"
import {
  Button,
  FilterChip,
  IconButton,
  Input,
  PokeballIcon,
  Segmented,
  StatusPill,
  TypeChip,
  TypeChips,
  TypeFilter,
  TypeGlyph,
  useTypeLabel,
} from "../../../pokedex/_components/ui"
import { DexBrand } from "../../../pokedex/_components/DexBrand"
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
      <code className="hidden font-pk-mono text-[0.6875rem] uppercase text-pk-surface-500 2xl:inline">{tk.solid}</code>
      <span
        className="ml-auto whitespace-nowrap font-pk-mono text-[0.6875rem] tabular-nums text-pk-surface-400"
        title={`${label}: etiqueta ${fmt(c.label)}:1 · glifo ${fmt(c.glyph)}:1 · borde ${fmt(c.rim)}:1`}
      >
        {fmt(c.label)} · {fmt(c.glyph)} · {fmt(c.rim)}
      </span>
    </div>
  )
}

function ControlsButtons() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="accent">Abrir ficha</Button>
      <Button variant="neutral">Cancelar</Button>
      <Button variant="soft">Solo favoritos</Button>
      <Button variant="ghost">Más tarde</Button>
      <Button variant="bad">Borrar</Button>
    </div>
  )
}

function ControlsChips() {
  const [a, setA] = React.useState(true)
  const [b, setB] = React.useState(false)
  return (
    <>
      <FilterChip pressed={a} onClick={() => setA((v) => !v)}>
        <BookmarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
        Solo favoritos
      </FilterChip>
      <FilterChip pressed={b} onClick={() => setB((v) => !v)}>Ocultar capturados</FilterChip>
      <FilterChip>Quitar filtros</FilterChip>
      <FilterChip disabled>Desactivado</FilterChip>
    </>
  )
}

function ControlsSegmented() {
  const [unit, setUnit] = React.useState("species")
  const [show, setShow] = React.useState("all")
  const [pal, setPal] = React.useState("none")
  const [clip, setClip] = React.useState("idle")
  return (
    <div className="flex flex-col items-start gap-4">
      <Segmented
        label="Unidad"
        value={unit}
        onChange={setUnit}
        options={[
          { value: "species", label: "Especies" },
          { value: "forms", label: "Formas" },
        ]}
      />
      <Segmented
        label="Mostrar"
        value={show}
        onChange={setShow}
        options={[
          { value: "all", label: "Todos", count: 1025 },
          { value: "caught", label: "Capturados", count: 312 },
          { value: "missing", label: "Faltan", count: 713 },
        ]}
      />
      <Segmented
        label="Paleta"
        variant="plain"
        mode="radio"
        value={pal}
        onChange={setPal}
        options={[
          { value: "none", label: "Normal" },
          { value: "shiny", label: "Variocolor" },
          { value: "hisui", label: "Hisui" },
        ]}
      />
      <div
        className="flex w-full items-center rounded-lg bg-gradient-to-br from-pk-surface-800 to-pk-surface-950 p-3"
      >
        <Segmented
          label="Animación"
          variant="overlay"
          mode="radio"
          value={clip}
          onChange={setClip}
          options={[
            { value: "idle", label: "Reposo" },
            { value: "attack", label: "Ataque" },
            { value: "faint", label: "Caída" },
          ]}
        />
      </div>
    </div>
  )
}

function ControlsTypeFilter() {
  const [type, setType] = React.useState<string | null>(null)
  return (
    <div className="flex min-h-[19rem] flex-wrap items-start gap-3">
      <TypeFilter size="sm" value={type} onChange={setType} label="Tipo" anyLabel="Cualquier tipo" />
      <TypeFilter size="md" value={type} onChange={setType} label="Tipo" anyLabel="Cualquier tipo" />
      <TypeFilter size="md" value={null} onChange={() => {}} label="Tipo" anyLabel="Desactivado" disabled />
    </div>
  )
}

export function PkPrimitivasChapter() {
  return (
    <>
      <Section
        id="pk-botones"
        kicker="Primitivas"
        title="Botones"
        lead="Acento para la acción principal, neutro para lo secundario, suave para lo que está activado. Siguen el acento del tipo, miden 32, 36 o 44 de alto y enseñan el foco con un contorno del color del acento."
      >
        <Sample
          job="variantes"
          title="Variantes"
          code='<Button variant="accent | neutral | soft | ghost | bad">'
          app="pk"
          col
        >
          <ControlsButtons />
        </Sample>

        <Sample
          job="tamanos"
          title="Tamaños"
          code='<Button size="sm | md | lg"> · <IconButton aria-label size>'
          app="pk"
          col
          note="Tres alturas: 32, 36 y 44. El botón de icono es cuadrado y lleva siempre nombre accesible, porque no tiene etiqueta visible."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent" size="sm">Pequeño</Button>
            <Button variant="accent" size="md">Mediano</Button>
            <Button variant="accent" size="lg">Grande</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <IconButton size="sm" aria-label="Compartir"><Share2 className="h-4 w-4" /></IconButton>
            <IconButton size="md" aria-label="Compartir"><Share2 className="h-4 w-4" /></IconButton>
            <IconButton size="lg" aria-label="Compartir"><Share2 className="h-5 w-5" /></IconButton>
          </div>
        </Sample>

        <Sample
          job="estados"
          title="Estados"
          code="rest · pressed · disabled"
          app="pk"
          col
          note="Tab o cursor para ver foco y hover. Con «pressed» el botón de icono es un interruptor. Desactivado: media opacidad y sin reacción al pasar el ratón."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent">En reposo</Button>
            <Button variant="neutral">En reposo</Button>
            <Button variant="accent" disabled>Desactivado</Button>
            <Button variant="neutral" disabled>Desactivado</Button>
            <Button variant="soft" disabled>Desactivado</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <IconButton aria-label="Favorito" pressed><BookmarkIcon className="h-4 w-4" /></IconButton>
            <IconButton aria-label="Favorito" pressed={false}><BookmarkIcon className="h-4 w-4" /></IconButton>
            <IconButton aria-label="Compartir" disabled><Share2 className="h-4 w-4" /></IconButton>
          </div>
        </Sample>

        <Sample
          job="cargando"
          title="Cargando"
          code="<Button loading>"
          app="pk"
          note="La etiqueta conserva su sitio, así que el botón no cambia de ancho al empezar la acción."
        >
          <Button variant="accent" loading>Guardando</Button>
          <Button variant="neutral" loading>Guardando</Button>
        </Sample>

        <Sample
          title="Como enlace"
          code="<Button href>"
          app="pk"
          note="Con enlace, el mismo botón navega."
        >
          <Button variant="accent" href={chapterHref("Pokédex/Primitivas", "pk-j-variantes")}>Ir a la colección</Button>
        </Sample>
      </Section>

      <Section
        id="pk-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Un campo de texto, tres maneras de elegir entre pocas opciones y una lista de tipos que sustituye al desplegable nativo."
      >
        <Sample
          job="campos"
          title="Campo de texto"
          code='<Input size="sm | md | lg" icon>'
          app="pk"
          col
          note="Al enfocar, el borde toma el acento y aparece el contorno de foco. El tamaño grande es el de la búsqueda de la cabecera."
        >
          <div className="grid w-full max-w-[26rem] gap-3">
            <Input size="sm" aria-label="Campo pequeño" placeholder="Pequeño, 32" />
            <Input size="md" aria-label="Campo mediano" icon={<SearchIcon className="h-4 w-4" />} placeholder="Mediano, 36, con icono" />
            <Input size="lg" aria-label="Campo grande" icon={<SearchIcon className="h-[1.0625rem] w-[1.0625rem]" />} placeholder="Grande, 44" />
            <Input size="md" aria-label="Campo desactivado" placeholder="Desactivado" disabled />
          </div>
        </Sample>

        <Sample
          job="seleccion"
          title="Segmentado"
          code='<Segmented variant="panel | plain | overlay" mode="pressed | radio">'
          app="pk"
          col
          note="Elegir una opción entre pocas. El panel lleva pista y número opcional; el plano se parte en varias líneas; el de superposición es translúcido para leerse sobre el modelo 3D."
        >
          <ControlsSegmented />
        </Sample>

        <Sample
          title="Chip de filtro"
          code="<FilterChip pressed>"
          app="pk"
          note="Un filtro que se activa y se desactiva. Sin «pressed» es una acción suelta, como quitar los filtros."
        >
          <ControlsChips />
        </Sample>

        <Sample
          title="Filtro de tipo"
          code='<TypeFilter size disabled>'
          app="pk"
          col
          note="Una lista de tipos que sustituye al desplegable nativo, que se pinta con los colores del sistema. Se maneja con flechas, Inicio, Fin, Intro y Escape."
        >
          <ControlsTypeFilter />
        </Sample>
      </Section>

      <Section
        id="pk-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead={<><code className="font-pk-mono text-[0.75rem] text-pk-primary-300">StatusPill</code> dice en qué punto de la captura está una entrada. Los tipos, que son la otra etiqueta de la Pokédex, tienen su propia sección más abajo.</>}
      >
        <Sample
          job="etiquetas"
          title="Estado de la entrada"
          code="<StatusPill status>"
          app="pk"
          note="Cuatro estados: tinta, fondo al 15 % y etiqueta traducida. El punto lleva un halo del mismo color y se puede quitar cuando la etiqueta ya basta. Un estado desconocido cae a «Desconocido» en vez de romperse. La píldora no es una región viva: si no muestra la etiqueta, la lleva como nombre accesible."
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

        <JobGap app="pk" job="paneles" />
      </Section>

      <Section
        id="pk-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
      >
        <JobGap app="pk" job="dialogo" />
        <JobGap app="pk" job="avisos" />
      </Section>

      <Section
        id="pk-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
      >
        <JobGap app="pk" job="progreso" />
        <JobGap app="pk" job="vacio" />
      </Section>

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
          note="Los colores se derivan del color base de cada tipo: el contraste se calcula, no se elige a ojo. Etiqueta sobre cuerpo ≥ 11:1, glifo sobre bloque ≥ 4,4:1 y el borde ≥ 3:1 contra el panel más claro — por eso Siniestro y Fantasma ya no se funden con el fondo."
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
          note="En tablas densas el badge va pequeño y con etiqueta; en resultados de búsqueda y en la cabecera compactada basta con el bloque (glifo y color), que lleva la etiqueta como nombre accesible."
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

        <Sample title="En la cabecera de la ficha" code="Cabecera de ficha, maqueta" app="pk" col>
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
            <span className="ml-auto font-pk-mono text-[0.6875rem] uppercase text-pk-surface-500">compactada</span>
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
        id="pk-marca"
        kicker="Pokédex"
        title="Pokéball y marca"
        lead={<><code className="font-pk-mono text-[0.75rem] text-pk-primary-300">PokeballIcon</code> es el glifo suelto de la pokéball: un SVG que hereda el color del contexto. La marca de la Pokédex es otra pieza, la de la derecha.</>}
      >
        <Sample title="Pokéball y marca" code="<PokeballIcon size color> · <DexBrand>" app="pk">
          <span className="text-pk-surface-400">
            <PokeballIcon size={16} />
          </span>
          <span className="text-pk-surface-100">
            <PokeballIcon size={24} />
          </span>
          <PokeballIcon size={32} color="#f97316" />
          <span className="mx-1 h-6 w-px bg-white/10" />
          <DexBrand />
          <DexBrand compact />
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
          note="El icono es opcional y las cifras de la derecha son libres: se suelen llenar con una o dos cifras resumen, en Orbitron tabular."
        >
          <div className="w-full">
            <PageHead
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
          code="<PageHead> con una sola cifra"
          app="pk"
        >
          <div className="w-full">
            <PageHead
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
          note="No es una primitiva sino el marco completo: monta la navegación real de la Pokédex (sus enlaces salen de esta guía de estilos) y una zona principal que hace scroll por dentro. Espera altura completa, así que aquí se le da un contenedor de 460px; la barra lateral sólo aparece en pantallas anchas."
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
