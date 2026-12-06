"use client"

import * as React from "react"
import { DEMO_SPRITE, DEMO_TEAM } from "../showcase-data"
import { Sample, Section } from "../showcase-shared"
import { Button, Empty, PokemonTypeGlyph, Seg, SkeletonStack, StatChip, toast } from "@boffmedia/ui"
import {
  DkApp,
  DkBack,
  DkBar,
  DkBarList,
  DkBody,
  DkCountryFilter,
  DkFlag,
  DkHeat,
  DkLive,
  DkPin,
  DkSearch,
  DkSelect,
  DkSplit,
  DkSub,
  DkSubNote,
  DkSprite,
  DkStepper,
  DkTable,
  DkTeam,
  DkTitle,
  DkTrend,
  DkType,
  DkUpdated,
} from "@/components/boffmedia/ui/tools/datakit"

const COUNTRIES = [
  { code: "ES", flag: "🇪🇸", name: "España", n: 46 },
  { code: "JP", flag: "🇯🇵", name: "Japón", n: 38 },
  { code: "US", flag: "🇺🇸", name: "Estados Unidos", n: 35 },
  { code: "IT", flag: "🇮🇹", name: "Italia", n: 21 },
  { code: "DE", flag: "🇩🇪", name: "Alemania", n: 17 },
  { code: "BR", flag: "🇧🇷", name: "Brasil", n: 12 },
]
const TABLE_ROWS = [
  { name: "Incineroar", uso: 51.2, delta: 2.1 },
  { name: "Flutter Mane", uso: 44.8, delta: -1.4 },
  { name: "Rillaboom", uso: 38.1, delta: 0.8 },
  { name: "Urshifu", uso: 33.5, delta: 3.2 },
]
const COMPACT_COLUMNS = [
  { key: "pk", label: "Pokémon" },
  { key: "a", label: "Lanzallamas", align: "right" as const },
  { key: "b", label: "Roca Afilada", align: "right" as const },
]
const COMPACT_ROWS = [
  { pk: "Incineroar", a: "72%", b: "34%" },
  { pk: "Flutter Mane", a: "58%", b: "91%" },
  { pk: "Amoonguss", a: "100%", b: "29%" },
]
const GLYPH_TYPES = [
  ["normal", "Normal"], ["fire", "Fuego"], ["water", "Agua"], ["electric", "Eléctrico"], ["grass", "Planta"], ["ice", "Hielo"],
  ["fighting", "Lucha"], ["poison", "Veneno"], ["ground", "Tierra"], ["flying", "Volador"], ["psychic", "Psíquico"], ["bug", "Bicho"],
  ["rock", "Roca"], ["ghost", "Fantasma"], ["dragon", "Dragón"], ["dark", "Siniestro"], ["steel", "Acero"], ["fairy", "Hada"],
] as const
const GLYPH_CATEGORIES = [
  ["physical", "Físico"], ["special", "Especial"], ["status", "Estado"],
] as const
const HEAT_COLS = ["0h", "4h", "8h", "12h", "16h", "20h"]
const ROUND_STEPS = [
  { value: "r1", label: "R1", status: "done" as const },
  { value: "r2", label: "R2", status: "pending" as const },
]
const ELO = [1500, 1516, 1531, 1522, 1540, 1554, 1548, 1566, 1580, 1573, 1591, 1608]
const RESULTS = ["win", "win", "win", "loss", "win", "win", "loss", "win", "win", "loss", "win", "win"]

function PinDemo() {
  const [on, setOn] = React.useState(true)
  return <DkPin checked={on} onClick={() => setOn(!on)} />
}
const NOOP = () => {}
function MiniTable({ sortKey }: { sortKey?: string }) {
  return (
    <DkTable
      aria-label="Estado de la cabecera"
      compact
      sortKey={sortKey}
      sortDir="desc"
      onSort={NOOP}
      columns={[
        { key: "pk", label: "Pokémon" },
        { key: "uso", label: "Uso", align: "right", sortable: true },
      ]}
    >
      <tbody>
        <tr>
          <th scope="row">Incineroar</th>
          <td className="mono text-right">51,2%</td>
        </tr>
      </tbody>
    </DkTable>
  )
}
function ToastDemo() {
  return (
    <Button size="sm" icon="plus" onClick={() => toast("Demo de solo lectura — el registro llegará con el backend.")}>
      Acción de demo
    </Button>
  )
}

export function DatosChapter() {
  const [q, setQ] = React.useState("")
  const [seg, setSeg] = React.useState("all")
  const [sel, setSel] = React.useState("regi")
  const [countries, setCountries] = React.useState<string[]>(["ES"])
  const [step, setStep] = React.useState("r5")
  const [sortKey, setSortKey] = React.useState<"uso" | "delta">("uso")
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc")
  const onSort = (k: string) => {
    if (k === sortKey) setSortDir((d) => (d === "desc" ? "asc" : "desc"))
    else {
      setSortKey(k as "uso" | "delta")
      setSortDir("desc")
    }
  }
  const sorted = [...TABLE_ROWS].sort((a, b) => (sortDir === "desc" ? -1 : 1) * (a[sortKey] - b[sortKey]))

  return (
    <>
      <Section
        id="dkchasis"
        kicker="Datos en vivo"
        title="Chasis de datos"
        lead={<>El armazón de una vista de datos: <code>DkApp</code> reserva la altura y la holgura lateral, <code>DkBar</code> es la barra pegajosa con volver y título, <code>DkSub</code> la subbarra con notas y <code>DkBody</code> el cuerpo. El scroll es siempre el de la página anfitriona.</>}
        states={[
          { state: "interactive", children: <DkBack onClick={NOOP} label="Volver" /> },
        ]}
      >
        <Sample
          title="Chasis completo"
          code="<DkApp> <DkBar> <DkSub> <DkBody>"
          col
          note={<>En una herramienta real <code>DkTitle</code> pinta el único <code>h1</code> de la página. Aquí se muestra como <code>div</code> para no duplicarlo, y el chasis va sin pegajosa ni altura mínima (<code>static</code>, <code>min-h-0</code>) para convivir con el resto del catálogo.</>}
        >
          <div className="w-full overflow-hidden border border-solid border-line">
            <DkApp className="min-h-0">
              <DkBar className="static">
                <DkBack onClick={NOOP} label="Volver" />
                <DkTitle as="div" label="Meta VGC" description="Reglamento I · últimos 30 días" />
              </DkBar>
              <DkSub className="static">
                <DkLive status="live" />
                <DkSubNote>Actualizado hace 14 s</DkSubNote>
              </DkSub>
              <DkBody className="pb-4">
                <p className="m-0 text-14 text-txt-muted">El cuerpo lleva la holgura lateral del chasis; cada vista pone aquí su tabla, sus gráficas o su cuadro.</p>
              </DkBody>
            </DkApp>
          </div>
        </Sample>
      </Section>

      <Section
        id="dkpiezas"
        kicker="Datos en vivo"
        title="Sprites y jugador"
        lead={<>Las piezas atómicas de las herramientas de datos: sprite con reserva tipográfica, fila de equipo, tipos canónicos, bandera y la estrella de «seguir jugador».</>}
        states={[
          { state: "interactive", children: <DkPin /> },
          { state: "checked", children: <DkPin checked /> },
        ]}
      >
        <Sample title="Sprite y equipo" code="<DkSprite> · <DkTeam slots>">
          <DkSprite src={DEMO_SPRITE} alt="" title="Incineroar" size={44} />
          <DkSprite alt="" title="Desconocido" size={44} />
          <DkTeam slots={DEMO_TEAM} size={30} />
        </Sample>
        <Sample title="Tipo, bandera y pin" code="<DkType> · <DkFlag> · <DkPin>">
          <DkType type="Fuego" />
          <DkType type="Fantasma" />
          <DkType type="Planta" small />
          <DkFlag flag="🇪🇸" code="ES" name="España" size={18} />
          <PinDemo />
        </Sample>
      </Section>

      <Section
        id="pokemontypeglyph"
        kicker="Datos en vivo"
        title="Glifo de tipo"
        lead={<>El icono de un tipo Pokémon (o de una categoría de movimiento) dibujado con <code>currentColor</code>: sigue el color del texto que lo rodea. Si el recurso no carga, aparece el glifo vectorial.</>}
        states={{ none: "solo-lectura" }}
      >
        <Sample title="Los dieciocho tipos" code="<PokemonTypeGlyph type size>">
          <ul className="m-0 grid w-full list-none grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-3 p-0">
            {GLYPH_TYPES.map(([key, label]) => (
              <li key={key} className="flex items-center gap-2 text-13 text-txt-muted">
                <span className="text-accent-bright">
                  <PokemonTypeGlyph type={key} size={20} />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </Sample>
        <Sample title="Categorías y tamaños" code="size={12 | 16 | 24}" note={<>El glifo hereda el color del contenedor: ponlo en un <code>span</code> con el tono que toque, nunca en un color propio.</>}>
          {GLYPH_CATEGORIES.map(([key, label]) => (
            <span key={key} className="inline-flex items-center gap-2 text-13 text-txt-muted">
              <PokemonTypeGlyph type={key} size={16} />
              {label}
            </span>
          ))}
          <span className="inline-flex items-end gap-3 text-txt">
            <PokemonTypeGlyph type="fire" size={12} />
            <PokemonTypeGlyph type="fire" size={16} />
            <PokemonTypeGlyph type="fire" size={24} />
          </span>
        </Sample>
      </Section>

      <Section
        id="dktabla"
        kicker="Datos en vivo"
        title="Tabla de datos"
        lead={<>Tabla densa con cabecera pegajosa y columnas ordenables (<code>aria-sort</code> incluido). Es la base de la clasificación de torneos, los jugadores del Meta y la divergencia.</>}
        states={[
          { state: "interactive", children: <MiniTable /> },
          { state: "current", label: "Orden actual", children: <MiniTable sortKey="uso" /> },
        ]}
        statesSize="md"
      >
        <Sample title="Ordenable" code="<DkTable columns sortKey onSort>" col>
          <div className="w-full">
            <DkTable
              aria-label="Demo de tabla"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
              columns={[
                { key: "n", label: "#", w: 40 },
                { key: "pk", label: "Pokémon" },
                { key: "uso", label: "Uso", w: 90, align: "right", sortable: true },
                { key: "delta", label: "Δ mes", w: 90, align: "right", sortable: true },
              ]}
            >
              <tbody>
                {sorted.map((r, i) => (
                  <tr key={r.name}>
                    <td className="mono text-txt-dim">
                      {i + 1}
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-[0.5625rem] font-semibold">
                        <DkSprite src={DEMO_SPRITE} alt="" size={28} />
                        {r.name}
                      </span>
                    </td>
                    <td className="mono text-right">
                      {r.uso.toFixed(1)}%
                    </td>
                    <td className={r.delta > 0 ? "mono text-right text-ok" : "mono text-right text-bad"}>
                      {r.delta > 0 ? "+" : ""}
                      {r.delta.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </DkTable>
          </div>
        </Sample>
        <Sample
          title="Compacta con cabecera de fila"
          code="<DkTable compact>"
          col
          note={<>Con <code>compact</code> las celdas bajan a 12 px y el <code>th scope=&quot;row&quot;</code> del cuerpo se dibuja como cabecera de fila. Es la forma de las matrices.</>}
        >
          <div className="w-full">
            <DkTable aria-label="Matriz de daño de ejemplo" compact columns={COMPACT_COLUMNS}>
              <tbody>
                {COMPACT_ROWS.map((r) => (
                  <tr key={r.pk}>
                    <th scope="row">{r.pk}</th>
                    <td className="mono text-right">{r.a}</td>
                    <td className="mono text-right">{r.b}</td>
                  </tr>
                ))}
              </tbody>
            </DkTable>
          </div>
        </Sample>
      </Section>

      <Section
        id="dkfiltros"
        kicker="Datos en vivo"
        title="Filtros y búsqueda"
        lead={<>Búsqueda con limpieza, segmentado con recuentos y select mono para contextos (formato, mes, torneo). El filtro de país es multi-selección con buscador, recuentos por país y píldoras retirables.</>}
        states={[
          { state: "interactive", children: <Seg value="" onChange={NOOP} aria-label="Filtro de estado" options={[{ value: "all", label: "Todas" }, { value: "final", label: "Final" }]} /> },
          { state: "selected", children: <Seg value="all" onChange={NOOP} aria-label="Filtro de estado" options={[{ value: "all", label: "Todas" }, { value: "final", label: "Final" }]} /> },
        ]}
      >
        <Sample title="Barra de filtrado" code="<DkSearch> · <Seg count> · <DkSelect>" col>
          <div className="flex w-full flex-wrap items-center gap-2.5">
            <DkSearch value={q} onChange={setQ} placeholder="Busca tu nombre o mesa…" />
            <Seg value={seg} onChange={setSeg} options={[{ value: "all", label: "Todas", count: 128 }, { value: "playing", label: "Jugando", count: 31 }, { value: "final", label: "Final", count: 97 }]} />
            <DkSelect label="Formato" className="w-full sm:w-auto" value={sel} onChange={setSel} options={[{ value: "regi", label: "VGC 2026 · Reg I" }, { value: "regh", label: "VGC 2026 · Reg H" }]} />
          </div>
        </Sample>
        <Sample title="Filtro de país" code="<DkCountryFilter options value>" col>
          <DkCountryFilter options={COUNTRIES} value={countries} onChange={setCountries} resultCount={46} noun="jugadores" />
        </Sample>
      </Section>

      <Section
        id="dkindicadores"
        kicker="Datos en vivo"
        title="Indicadores"
        lead={<>KPI con tono semántico, barra proporcional victoria/derrota, estados en vivo y el «actualizado hace Ns» con refresco manual.</>}
        states={{ none: "solo-lectura" }}
      >
        <Sample title="KPI" code="<StatChip size=md value label tone>">
          <div className="grid w-full max-w-[35rem] grid-cols-2 gap-2 sm:grid-cols-4">
            <StatChip size="md" value="128" label="Jugadas" />
            <StatChip size="md" value="61%" label="Win rate" tone="ok" />
            <StatChip size="md" value="1608" label="ELO" tone="accent" />
            <StatChip size="md" value="4D" label="Racha" tone="bad" />
          </div>
        </Sample>
        <Sample
          title="KPI con segunda línea"
          code="<StatChip hint delta>"
          note={<>El tono colorea la regla superior y la cifra del dato que califica; <code>hint</code> es una segunda línea descriptiva, siempre atenuada, y solo la variación (<code>delta</code>) lleva color.</>}>
          <div className="grid w-full max-w-[35rem] grid-cols-1 gap-2 sm:grid-cols-3">
            <StatChip size="md" value="128" label="Jugadas" hint="de 140 inscritos" />
            <StatChip size="md" value="61%" label="Win rate" tone="ok" delta="+2,1 pts" hint="últimos 30 días" />
            <StatChip size="md" value="1608" label="ELO" tone="accent" delta="+17" hint="máximo de la temporada" />
          </div>
        </Sample>
        <Sample title="Split V/D" code="<DkSplit win loss draw>" col>
          <div className="grid w-[17.5rem] gap-2">
            <DkSplit win={14} loss={6} />
            <DkSplit win={5} loss={9} draw={2} />
          </div>
        </Sample>
        <Sample title="Estado y frescura" code="<DkLive status> · <DkUpdated live>">
          <DkLive status="live" />
          <DkLive status="playing" />
          <DkLive status="pending" />
          <DkLive status="final" />
          <DkLive status="soon" />
          <DkUpdated updatedAt={Date.now() - 14000} live onRefresh={() => {}} />
        </Sample>
      </Section>

      <Section
        id="dkgraficas"
        kicker="Datos en vivo"
        title="Gráficas"
        lead={<>Línea de progresión con base punteada y puntos por resultado, lista con barras proporcionales y rejilla de intensidad para actividad.</>}
        states={{ none: "solo-lectura" }}
      >
        <Sample title="Progresión" code="<DkTrend lines baseline dots>" col>
          <div className="w-full max-w-[35rem]">
            <DkTrend height={150} baseline={1500} lines={[{ values: ELO, color: "var(--accent)", width: 2, dots: RESULTS }]} />
          </div>
        </Sample>
        <Sample title="Lista con barras" code="<DkBarList items>" col>
          <div className="w-full max-w-[26.25rem]">
            <DkBarList
              items={[
                { name: "Protección", pct: 82.4 },
                { name: "Lanzallamas", pct: 64.1 },
                { name: "Golpe Bajo", pct: 51.9 },
                { name: "Terremoto", pct: 33.2 },
              ]}
            />
          </div>
        </Sample>
        <Sample title="Actividad" code="<DkHeat rows cols value>" col>
          <div className="w-full max-w-[35rem]">
            <DkHeat rows={["Lun", "Mié", "Vie", "Dom"]} cols={HEAT_COLS} max={6} value={(r, c) => ((r * 7 + c * 3) % 11 > 6 ? ((r + c) % 6) + 1 : 0)} />
          </div>
        </Sample>
      </Section>

      <Section
        id="dkrondas"
        kicker="Datos en vivo"
        title="Rondas y cuadro"
        lead={<>Stepper de rondas suizas con marcas de ronda terminada, ronda actual y ronda pendiente y el layout de cuadro de eliminación directa — el contenido de cada cruce lo pone el anfitrión.</>}
        states={[
          { state: "interactive", children: <DkStepper value="" onChange={NOOP} steps={ROUND_STEPS} /> },
          { state: "current", children: <DkStepper value="r2" onChange={NOOP} steps={ROUND_STEPS} /> },
        ]}
      >
        <Sample title="Stepper de rondas" code="<DkStepper steps value>" col>
          <DkStepper
            value={step}
            onChange={setStep}
            steps={[
              { value: "r1", label: "R1", status: "done" },
              { value: "r2", label: "R2", status: "done" },
              { value: "r3", label: "R3", status: "done" },
              { value: "r4", label: "R4", status: "done" },
              { value: "r5", label: "R5", status: "live" },
              { value: "cut", label: "Top Cut", status: "pending" },
            ]}
          />
        </Sample>
      </Section>

      <Section
        id="dkestadosvivo"
        kicker="Datos en vivo"
        title="Carga, vacío y avisos"
        lead={<>Skeletons al cambiar de contexto, estado vacío con acción de recuperación y toast para acciones de demo.</>}
        states={[
          { state: "loading", children: <SkeletonStack rows={2} h={14} /> },
          { state: "empty", children: <Empty size="inline" titleAs="p" icon="search" title="Sin datos" /> },
        ]}
      >
        <Sample title="Skeleton" code="<SkeletonStack rows h>" col>
          <div className="w-full max-w-[26.25rem]">
            <SkeletonStack rows={4} h={38} />
          </div>
        </Sample>
        <Sample title="Vacío" code="<Empty size=panel icon title description>" col>
          <div className="w-full max-w-[30rem]">
            <Empty size="panel" titleAs="p" icon="search" title="Sin resultados" description="Ningún jugador coincide con el filtro actual.">
              <Button size="sm">Limpiar filtros</Button>
            </Empty>
          </div>
        </Sample>
        <Sample title="Toast" code="toast()">
          <ToastDemo />
        </Sample>
      </Section>
    </>
  )
}
