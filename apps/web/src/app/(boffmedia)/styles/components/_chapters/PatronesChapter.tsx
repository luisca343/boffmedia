"use client"

import { Sample, Section } from "../showcase-shared"
import { Avatar, Badge, Button, CodeBlock, DataList, Empty, ErrorState, IconButton, Input, Panel, Ph, Progress, Rank, RankRow, SearchInput, LoadingState, Seg, Select, Skeleton, SkeletonCards, SkeletonList, SkeletonLines, StatChip, Stats, Table, Third, ToolBar, ToolBarSpacer, ToolBarDivider, ToolHeader, ToolHeaderButton, ToolTitle, ToolStrip, BackLink, SectionBar, ToolActions } from "@boffmedia/ui"

/** Page patterns for the "Patrones de página" section. The routes are real
 *  examples of each pattern, so the list doubles as a migration checklist. */
const PAGE_PATTERNS = [
  {
    name: "Índice",
    top: "header" as const,
    code: "<PageFrame> + <ToolHeader>",
    note: <>Listas y tableros: /eventos, /torneos, /foro, /app, /contacto, legal. Título en <code>ToolHeader</code> (una sola talla), después <code>ToolBar</code> y el contenido.</>,
  },
  {
    name: "Hub",
    top: "hero" as const,
    code: "VideoHero | CategoryLanding",
    note: <>La puerta de una sección, con arte: /herramientas, /pokemon. El hero ocupa todo el ancho; su texto y el contenido van en <code>wrap-wide</code>.</>,
  },
  {
    name: "Detalle",
    top: "banner" as const,
    code: "EventBanner | GameHero | ProfileHero",
    note: <>Una sola cosa: /eventos/[id], /juegos/[id], /u/[handle]. Banner propio y contenido en <code>wrap-wide</code>.</>,
  },
]

export function PatronesChapter() {

  return (
    <>
            <Section id="paneles" kicker="Patrones" title="Paneles">
              <Sample title="Panel con cabecera" code="<Panel title aside>" col>
                <Panel title="Próximos eventos" aside={<Badge tone="live">En vivo</Badge>}>
                  <p className="text-txt-muted text-14">El contenido vive aquí. La esquina superior derecha lleva el corte de 16px — la firma del sistema.</p>
                </Panel>
              </Sample>
              <Sample title="Tercio inferior (fila de evento)" code="<Third>" col>
                <div className="grid gap-3">
                  <Third date="14" month="Jun" title="Torneo Pixelmon Wingull 2" meta="Torneo · Servidor Wingull" side={<Badge tone="new">Inscripción</Badge>} onClick={() => {}} />
                  <Third date="21" month="Jun" title="Minecraft Bingo · Edición rápida" meta="Competitivo · Servidor Bingo" side={<Badge>Próximo</Badge>} muted />
                </div>
              </Sample>
              <Sample title="Bloque de estadísticas" code="<Stats>">
                <div className="w-full overflow-x-auto">
                  <Stats
                    items={[
                      { n: <>412<b>+</b></>, l: "Jugadores" },
                      { n: "96", l: "Plazas" },
                      { n: "03", l: "Eventos" },
                    ]}
                  />
                </div>
              </Sample>
            </Section>

            <Section
              id="chasis"
              kicker="Patrones"
              title="Chasis de herramientas"
              lead={<>Toda herramienta se monta sobre las mismas cuatro piezas. <code>ToolHeader</code> tiene dos densidades: <code>page</code> (cabecera editorial: kicker, titular en cursiva, entradilla y métricas) y <code>bar</code> (una fila fija de 52px: título, vistas, contexto y acciones). Las herramientas usan <code>bar</code>; <code>page</code> queda para portadas. <code>ToolBar</code> es la fila de controles que va debajo, <code>StatChip</code> la métrica de cabecera. Ya no hay sellos decorativos: <code>ToolSeal</code> está obsoleto para cabeceras.</>}
            >
              <Sample
                title="Cabecera de página"
                code={'<ToolHeader title sub meta>'}
                col
                note={<>La regla de densidad: <code>bar</code> si la herramienta tiene controles permanentes, ocupa el viewport o alberga rutas hijas; <code>page</code> en cualquier otro caso — y <code>page</code> desempata, porque una cabecera de página puede colgar un <code>ToolBar</code> fijo debajo mientras que una franja nunca puede hacerle sitio a un titular.</>}
              >
                <ToolHeader
                  title={<>Claves de <em>Steam</em></>}
                  sub="Catálogo de juegos que repartimos en la comunidad."
                  meta={
                    <>
                      <StatChip icon="layers" value={128} label="total" />
                      <StatChip icon="bookmark" value={41} label="disponibles" tone="ok" />
                      <StatChip icon="check" value={87} label="entregadas" tone="used" />
                    </>
                  }
                />
              </Sample>

              <Sample title="Cabecera de franja" code={'<ToolHeader density="bar" title sub meta>'} col note={<>Una fila, 52px. El título es un <code>h1</code> en la cara display; el subtítulo es una línea de texto normal, truncada y oculta bajo <code>sm</code>. Sin sello ni icono decorativo.</>}>
                <div className="w-full border border-solid border-line">
                  <ToolHeader
                    density="bar"
                    title="Meta VGC"
                    sub="Regulación H · 30 días"
                    meta={<span>4 812 equipos</span>}
                    className="static"
                  />
                </div>
              </Sample>

              <Sample
                title="Fila de controles"
                code={'<ToolBar filters note>'}
                col
                note={<>Orden canónico: búsqueda · seg · select · <code>ToolBarSpacer</code> · vista · una acción principal. Los chips de filtro van en <code>filters</code> (segunda fila) y el recuento en <code>note</code> (tercera): incrustados en la fila, ambos la reordenan cada vez que cambia el filtro.</>}
              >
                <div className="w-full">
                  <ToolBar
                    filters={
                      <>
                        <StatChip value={9} label="planta" />
                        <StatChip value={4} label="fuego" tone="accent" />
                      </>
                    }
                    note="Mostrando 60 de 1 284"
                  >
                    <SearchInput value="" onChange={() => {}} placeholder="Buscar carta…" className="min-w-[12.5rem] flex-1" />
                    <Select value="num" onChange={() => {}} ariaLabel="Orden" className="w-auto min-w-[11.25rem]" options={[{ value: "num", label: "Orden: Número" }]} />
                    <ToolBarSpacer />
                    <Seg value="m" onChange={() => {}} options={[{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }]} />
                  </ToolBar>
                </div>
              </Sample>

              <Sample title="Franja con título y sub-fila" code={'<ToolStrip sub>'} col note={<>La barra fija que encabeza una herramienta: sticky por defecto. La fila inferior <code>sub</code> alberga filtros, tabs o controles secundarios. El interior es un flex que distribuye sus hijos sin más; <code>ml-auto</code> empuja lo que sigue a la derecha.</>}>
                <div className="w-full border border-solid border-line">
                  <ToolStrip sub={<>
                    <Seg value="m" onChange={() => {}} options={[{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }]} />
                    <Button size="sm">Aplicar</Button>
                  </>}>
                    <SearchInput value="" onChange={() => {}} placeholder="Buscar…" className="min-w-[12.5rem] flex-1" />
                    <ToolBarSpacer />
                    <Seg value="asc" onChange={() => {}} options={[{ value: "asc", label: "A–Z" }, { value: "desc", label: "Z–A" }]} />
                  </ToolStrip>
                </div>
              </Sample>

              <Sample title="Barra de herramienta completa" code={'<ToolHeader density="bar" tabs context actions hue>'} col note={<>Título · vista inline · …flex… · contexto (Reglamento) | acciones. Una sola acción principal (<code>primary</code>, sólida, con el acento del juego); el resto son fantasmas sin borde; importar y exportar se pliegan en «Más acciones» bajo <code>xl</code>; restablecer es un icono tranquilo y pide confirmación en un globo anclado. La vista baja a una segunda fila solo si no cabe. El acento (<code>hue</code>) recolorea pestañas, botón principal y anillo de foco.</>}>
                <div className="w-full border border-solid border-line">
                  <ToolHeader
                    density="bar"
                    hue="hsl(152 58% 56%)"
                    title="Calculadora"
                    sub="Demo · sin datos"
                    tabs={
                      <Seg value="a" onChange={() => {}} options={[{ value: "a", label: "Combate" }, { value: "m", label: "Matriz" }, { value: "v", label: "Velocidad" }]} />
                    }
                    context={
                      <Select value="reg" onChange={() => {}} ariaLabel="Reglamento" className="w-auto min-w-[9rem]" options={[{ value: "reg", label: "Reglamento H" }]} />
                    }
                    actions={
                      <ToolActions
                        labels={{ share: "Compartir", save: "Guardar", saves: "Guardados", import: "Importar", export: "Exportar", reset: "Restablecer", resetConfirm: "¿Restablecer todo?", resetYes: "Sí, restablecer", cancel: "Cancelar", more: "Más acciones", noSaves: "Sin guardados" }}
                        primary="save"
                        onShare={() => {}}
                        onSave={() => {}}
                        saves={[{ id: "a", name: "Equipo lluvia" }]}
                        onLoadSave={() => {}}
                        onImport={() => {}}
                        onExport={() => {}}
                        rare={["import", "export"]}
                        onReset={() => {}}
                      />
                    }
                  />
                </div>
              </Sample>

              <Sample title="Botones de cabecera" code={'<ToolHeaderButton tone label icon iconOnlyBelow>'} col note={<>Para controles propios de una herramienta (p. ej. «Nueva sesión»): misma gramática que <code>ToolActions</code>. <code>primary</code> es sólido, <code>ghost</code> no tiene borde, <code>icon</code> es un cuadrado con el nombre solo para lectores de pantalla. Cada uno debe llevar <code>label</code>.</>}>
                <div className="flex flex-wrap items-center gap-2">
                  <ToolHeaderButton tone="primary" icon="plus" label="Nueva sesión" />
                  <ToolHeaderButton tone="ghost" icon="layers" label="Equipos" iconOnlyBelow="lg" />
                  <ToolHeaderButton tone="icon" icon="refresh" label="Restablecer" />
                </div>
              </Sample>

              <Sample title="Enlace atrás" code={'<BackLink label href|onBack>'} note={<>«Atrás» + icono de flecha. El átomo que aparece aislado en formularios o compartiendo fila con otro control. Su forma completa es <code>SectionBar</code>.</>}>
                <BackLink label="Anterior" href="#" />
              </Sample>

              <Sample title="Barra de sección" code={'<SectionBar label title actions bordered>'} col note={<>Barra de profundidad 1: enlace atrás, opcionalmente nombre de la sección, opcionalmente acciones (Guardar/Cancelar). <code>bordered</code> la hace fixed (altura explícita); sin él, fluye con la página (altura mínima).</>}>
                <div className="w-full">
                  <SectionBar label="Volver" title="Editar equipo" actions={<Button size="sm" variant="pri">Guardar</Button>} bordered />
                </div>
              </Sample>

              <Sample title="Divisor de barra" code={'<ToolBarDivider>'} note={<>Línea vertical fina (1px) que agrupa controles en una <code>ToolBar</code>. Ejemplo: búsqueda · divisor · opciones de vista.</>}>
                <div className="flex items-center gap-3 p-4 border border-solid border-line bg-panel">
                  <SearchInput value="" onChange={() => {}} placeholder="Buscar…" className="w-[10rem]" />
                  <ToolBarDivider />
                  <Seg value="m" onChange={() => {}} options={[{ value: "s", label: "S" }, { value: "m", label: "M" }]} />
                </div>
              </Sample>

              <Sample title="Métrica y título" code={'<StatChip variant> · <ToolTitle as>'} note={<>El título de una barra es un <code>h1</code> (cambiar con <code>as</code> donde la página ya tenga uno). El sello decorativo ya no existe en cabeceras.</>}>
                <StatChip icon="gift" value={12} label="gratis" tone="ok" />
                <StatChip icon="flame" value="48 €" label="ahorrado" tone="accent" />
                <StatChip variant="tile" value="1 284" label="archivos" />
                <ToolTitle title="Armería" sub="Monster Hunter Wilds" />
              </Sample>
            </Section>

            <Section
              id="paginas"
              kicker="Patrones"
              title="Patrones de página"
              lead={<>Tres formas de página que comparten <strong>un solo borde</strong> (<code>wrap-wide</code>) y se distinguen por su parte de arriba. El margen lateral es un token: 20px en móvil (el mismo del navbar), 40px en escritorio y más en pantallas grandes. Una página con prosa limita la medida de su columna de texto, nunca el marco.</>}
            >
              <div className="grid gap-4 min-[900px]:grid-cols-3">
                {PAGE_PATTERNS.map((p) => (
                  <Sample key={p.name} title={p.name} code={p.code} col note={p.note}>
                    <div aria-hidden="true" className="grid w-full gap-1.5 border border-solid border-line bg-base p-2.5">
                      {p.top === "hero" ? (
                        <div className="-mx-2.5 -mt-2.5 mb-1 h-16 bg-[linear-gradient(120deg,var(--accent-soft),var(--panel-2))]" />
                      ) : p.top === "banner" ? (
                        <div className="h-12 border-l-4 border-solid border-accent bg-panel-2" />
                      ) : (
                        <div className="grid gap-1 border-b border-solid border-line pb-2">
                          <span className="h-3.5 w-2/5 bg-txt/80" />
                          <span className="h-1.5 w-3/5 bg-txt-dim/60" />
                        </div>
                      )}
                      {Array.from({ length: 3 }, (_, i) => (
                        <span key={i} className="h-4 bg-panel-2" />
                      ))}
                    </div>
                  </Sample>
                ))}
              </div>
            </Section>

            <Section
              id="geometria"
              kicker="Patrones"
              title="Geometría de corte"
              lead={<>Cada forma tiene un trabajo. Elegir la equivocada es el error de diseño más frecuente del sistema, porque las cuatro se ven «cortadas» y sólo una es correcta en cada sitio.</>}
            >
              <Sample
                title="Qué forma va en qué"
                code=".cut · .cut-corner · .cut-tag · .cut-seal"
                col
                note={<>Las diagonales no sobreviven a un <code>clip-path</code>: el recorte se come el borde CSS. Por eso cada forma va acompañada de su trazo (<code>-edge</code>), y el color hay que pasarlo por <code>--cut-line</code> además de por <code>border-*</code> — si sólo se cambia el borde, las diagonales se quedan en <code>--line</code> y la pieza parece medio delineada.</>}
              >
                <div className="grid w-full gap-3 sm:grid-cols-2">
                  {[
                    { cls: "cut cut-edge-slant [--cut:8px] [--cut-line:var(--line-2)]", name: ".cut", use: "Píldoras, botones, chips, badges" },
                    { cls: "cut-corner cut-corner-edge [--cut-line:var(--line-2)]", name: ".cut-corner", use: "Contenedores: paneles, tarjetas, barras — la firma del sistema" },
                    { cls: "cut-tag cut-tag-edge [--cut-line:var(--line-2)]", name: ".cut-tag", use: "Campos: input, select, textarea, búsqueda, sellos" },
                    { cls: "cut-seal cut-seal-edge [--cut-line:var(--line-2)]", name: ".cut-seal", use: "Avisos y tiras de notificación (Banner)" },
                  ].map((g) => (
                    <div key={g.name} className={`${g.cls} border border-solid border-line-2 bg-panel p-4`}>
                      <code className="font-mono text-12 font-semibold text-accent">{g.name}</code>
                      <p className="mt-1 text-13 leading-[1.45] text-txt-muted">{g.use}</p>
                    </div>
                  ))}
                </div>
              </Sample>
            </Section>

            <Section id="datos" kicker="Patrones" title="Datos">
              <Sample title="Ranking" code="<Rank> + <RankRow>" col>
                <Rank>
                  <RankRow rank="1" name="AxelCraft" team="Equipo Volt" pts="12 480" unit="pts" top3 />
                  <RankRow rank="2" name="NovaPixel" team="Equipo Aqua" pts="11 920" unit="pts" top3 />
                  <RankRow rank="4" name="Zenor" team="Equipo Volt" pts="9 815" unit="pts" />
                </Rank>
              </Sample>
              <Sample title="Tabla" code="<Table>" col>
                <Table
                  columns={[
                    { key: "player", label: "Jugador" },
                    { key: "game", label: "Juego" },
                    { key: "ach", label: "Logros" },
                    { key: "pts", label: "Puntos", numeric: true },
                  ]}
                  rows={[
                    { player: "RotomChef", game: "VGC", ach: <Badge tone="ok">31</Badge>, pts: "4 820" },
                    { player: "EnderQueen", game: "Minecraft", ach: <Badge tone="ok">28</Badge>, pts: "4 510" },
                    { player: "TeraBlast", game: "VGC", ach: <Badge tone="ok">26</Badge>, pts: "4 180" },
                  ]}
                />
              </Sample>
              <Sample title="Tabla densa" code="<Table dense columns={[{ align, width, srOnly }]}>" col note={<>La tabla de trabajo: celdas ajustadas a un control de 32 px, cabeceras en gris tenue y columnas con <code>width</code> / <code>align</code>. Un <code>Input</code>, un <code>Select</code> y un <code>Button</code> en <code>size=&quot;sm&quot;</code> caben en la fila sin estirarla.</>}>
                <Table
                  dense
                  columns={[
                    { key: "seed", label: "#", width: "64px", align: "center" },
                    { key: "who", label: "Participante" },
                    { key: "entry", label: "Entrada" },
                    { key: "status", label: "Estado", width: "176px" },
                    { key: "actions", label: "Acciones", width: "88px", align: "right", srOnly: true },
                  ]}
                  rows={[
                    {
                      seed: <Input size="sm" defaultValue="1" className="w-12 text-center font-mono" aria-label="Seed" />,
                      who: <span className="flex items-center gap-2"><Avatar size="sm">R</Avatar><span className="font-semibold">RotomChef</span> 🇪🇸</span>,
                      entry: <span className="flex gap-1"><Badge tone="ok">✓ check-in</Badge><Badge tone="ok">✓ equipo</Badge></span>,
                      status: <Select size="sm" value="active" options={[{ value: "active", label: "Activo" }, { value: "dropped", label: "Fuera" }]} ariaLabel="Estado" />,
                      actions: <span className="inline-flex gap-1"><IconButton size="sm" variant="ghost" name="eye" label="Ver" /><IconButton size="sm" variant="ghost" name="x" label="Quitar" /></span>,
                    },
                    {
                      seed: <Input size="sm" placeholder="—" className="w-12 text-center font-mono" aria-label="Seed" />,
                      who: <span className="flex items-center gap-2"><Avatar size="sm">E</Avatar><span className="font-semibold">EnderQueen</span></span>,
                      entry: <span className="flex gap-1"><Badge tone="warn">falta check-in</Badge><Badge tone="ok">✓ equipo</Badge></span>,
                      status: <Select size="sm" value="active" options={[{ value: "active", label: "Activo" }, { value: "dropped", label: "Fuera" }]} ariaLabel="Estado" />,
                      actions: <span className="inline-flex gap-1"><IconButton size="sm" variant="ghost" name="eye" label="Ver" /><IconButton size="sm" variant="ghost" name="x" label="Quitar" /></span>,
                    },
                  ]}
                />
              </Sample>
              <Sample title="Progreso" code="<Progress>" col>
                <div className="grid gap-[0.875rem]">
                  <Progress value={62} />
                  <Progress value={28} />
                </div>
              </Sample>
              <Sample title="Lista de datos" code="<DataList rows>" col note={<>Pares etiqueta/valor para fichas y detalles; el valor va a la derecha, con opción <code>mono</code>, <code>icon</code> y filas <code>wide</code> a línea completa.</>}>
                <div className="w-full max-w-[27.5rem]">
                  <DataList
                    rows={[
                      { label: "Formato", value: "Dobles VGC", icon: "gamepad" },
                      { label: "Regulación", value: "H" },
                      { label: "Plazas", value: "96 / 128", mono: true },
                      { label: "Objeto", value: "Sitrus Berry", icon: "star", mono: true },
                      { label: "Notas", value: "Lead de Incineroar + Flutter Mane para presionar Trick Room.", wide: true },
                    ]}
                  />
                </div>
              </Sample>
              <Sample title="Bloque de código" code="<CodeBlock lines label copyText scan>" col note={<>Bloque monoespaciado con cabecera y botón de copiar; <code>scan</code> añade el barrido de sintonización y <code>tone=&quot;accent&quot;</code> tiñe el texto.</>}>
                <div className="w-full max-w-[27.5rem]">
                  <CodeBlock
                    label="Código · US / JP"
                    tone="accent"
                    scan
                    copyText="9F3K-2XQW-7T"
                    lines={["9F3K-2XQW-7T"]}
                  />
                </div>
              </Sample>
            </Section>

            <Section
              id="estados"
              kicker="Patrones"
              title="Estados"
              lead={<>Vacío, error y carga comparten marco, así que una vista que pasa de uno a otro no salta. El tamaño lo decide el contenedor: <code>page</code> cuando el estado es toda la vista, <code>panel</code> dentro de un panel, pestaña o cajón, <code>inline</code> en una fila.</>}
            >
              <Sample title="Los tres estados · panel" code={'<Empty | ErrorState | LoadingState size="panel">'} col note={<>Vacío es un resultado correcto sin datos; error es una carga que ha fallado. Piden cosas distintas a la persona, así que nunca se muestra un fallo como vacío.</>}>
                <div className="grid w-full gap-3 md:grid-cols-3">
                  <div className="border border-dashed border-line-2">
                    <Empty size="panel" icon="trophy" title="Sin torneos" lead="Aún no te has inscrito en ningún torneo." />
                  </div>
                  <div className="border border-dashed border-line-2">
                    <ErrorState size="panel" title="No se han podido cargar los torneos" onRetry={() => {}} />
                  </div>
                  <div className="border border-dashed border-line-2">
                    <LoadingState size="panel" title="Cargando torneos" />
                  </div>
                </div>
              </Sample>
              <Sample title="Error · página" code="<ErrorState onRetry retrying>" col note={<>Sin <code>title</code> usa el texto genérico del catálogo. El botón de reintentar sale solo con <code>onRetry</code>; <code>retrying</code> lo marca como ocupado.</>}>
                <div className="w-full border border-dashed border-line-2">
                  <ErrorState onRetry={() => {}} retrying />
                </div>
              </Sample>
              <Sample title="Tamaño inline" code={'size="inline"'} col>
                <div className="grid w-full gap-3 md:grid-cols-2">
                  <div className="border border-dashed border-line-2">
                    <Empty size="inline" icon="search" title="Sin resultados" lead="Ningún objeto coincide con el filtro." />
                  </div>
                  <div className="border border-dashed border-line-2">
                    <ErrorState size="inline" title="No se ha guardado" lead="Revisa la conexión y vuelve a intentarlo." onRetry={() => {}} />
                  </div>
                </div>
              </Sample>
              <Sample title="Esqueletos de carga" code="<SkeletonLines | SkeletonList | SkeletonCards>" col note={<>Cuando la forma del resultado se conoce, un esqueleto de esa forma es mejor que <code>LoadingState</code>: no salta al llegar los datos.</>}>
                <div className="grid w-full gap-6 md:grid-cols-2">
                  <SkeletonLines lines={3} />
                  <SkeletonList rows={3} avatar trailing />
                </div>
                <div className="mt-6 w-full">
                  <SkeletonCards count={4} min="12rem" media={90} />
                </div>
              </Sample>
              <Sample title="Estado vacío · página" code="<Empty>" col>
                <div className="border border-dashed border-line-2">
                  <Empty icon="calendar" title="Sin eventos" lead="Cuando haya eventos programados aparecerán aquí, con inscripción y cuenta atrás.">
                    <Button variant="pri" size="sm">
                      Sugerir un evento
                    </Button>
                  </Empty>
                </div>
              </Sample>
              <Sample title="Placeholder de imagen" code="<Ph>">
                <Ph label="key art — personajes wingull 2" style={{ width: 300, height: 140 }} />
              </Sample>
              <Sample title="Skeleton" code="<Skeleton w h avatar>" col note={<>La base genérica de carga que las herramientas especializan (listas, carátulas, huecos de equipo). Se detiene con reduce-motion.</>}>
                <div className="flex gap-[0.875rem] items-center w-full max-w-[26.25rem]">
                  <Skeleton w={48} h={48} avatar />
                  <div className="flex-1 grid gap-2">
                    <Skeleton w="60%" h={13} />
                    <Skeleton w="92%" h={9} />
                    <Skeleton w="40%" h={9} />
                  </div>
                </div>
              </Sample>
            </Section>
    </>
  )
}
