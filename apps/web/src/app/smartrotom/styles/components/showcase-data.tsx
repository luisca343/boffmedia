import type { AppKey } from "./showcase-shared"

// Index model for the SmartRotom showcase. Mirrors the Boffmedia showcase's
// `showcase-data.tsx`, with one addition: a chapter carries the `app` whose design
// system it documents, because SmartRotom is many systems rather than one.
// Domains ARE the systems, so `DOMAINS.length` IS the count —
// the page reads it from here rather than restating it in prose.

export interface SecMeta {
  id: string
  label: string
}
export interface Chapter {
  name: string
  dom: string
  app: AppKey
  sections: SecMeta[]
}

// ── jobs ────────────────────────────────────────────────────────────────────
// Twelve jobs every design system is asked to do, in one order. Each Primitivas chapter
// (except Misiones, which keeps its own order, and MewTube and MewTwitch, which
// document one Kit chapter each) renders them in five
// canonical sections, so the same job sits in the same place in every app.
export const JOBS = [
  { id: "variantes", label: "Variantes" },
  { id: "tamanos", label: "Tamaños" },
  { id: "estados", label: "Estados" },
  { id: "cargando", label: "Cargando" },
  { id: "campos", label: "Campos" },
  { id: "seleccion", label: "Selección" },
  { id: "etiquetas", label: "Etiquetas y tonos" },
  { id: "paneles", label: "Paneles y tarjetas" },
  { id: "dialogo", label: "Diálogo" },
  { id: "avisos", label: "Avisos" },
  { id: "progreso", label: "Progreso" },
  { id: "vacio", label: "Vacío y carga" },
] as const
export type JobId = (typeof JOBS)[number]["id"]

export const JOB_GROUPS: readonly { id: string; label: string; jobs: readonly JobId[] }[] = [
  { id: "botones", label: "Botones", jobs: ["variantes", "tamanos", "estados", "cargando"] },
  { id: "campos", label: "Campos y selección", jobs: ["campos", "seleccion"] },
  { id: "etiquetas", label: "Etiquetas y paneles", jobs: ["etiquetas", "paneles"] },
  { id: "dialogo", label: "Diálogo y avisos", jobs: ["dialogo", "avisos"] },
  { id: "estados", label: "Progreso, carga y vacío", jobs: ["progreso", "vacio"] },
]

/** Anchor id of a job specimen (or JobGap) inside an app's Primitivas chapter. */
export const jobAnchor = (app: AppKey, job: JobId) => `${app}-j-${job}`
/** Section id of a canonical group inside an app's Primitivas chapter. */
export const groupSectionId = (app: AppKey, group: string) => `${app}-${group}`

// Sections after the five canonical ones, per app. A chapter writer edits only its own apps.
const PRIM_EXTRAS: Partial<Record<AppKey, SecMeta[]>> = {
  sb: [
    { id: "sb-avatares", label: "Avatares" },
    { id: "sb-cabeceras", label: "Cabeceras" },
  ],
  ca: [{ id: "ca-avatares", label: "Avatar y presencia" }],
  nt: [{ id: "nt-ayudas", label: "Tooltip y menú" }],
  pk: [
    { id: "pk-tipos", label: "Tipos" },
    { id: "pk-marca", label: "Pokéball y marca" },
    { id: "pk-cabeceras", label: "Cabeceras" },
  ],
  ft: [{ id: "ft-avatares", label: "Avatares y cifras" }],
  rk: [
    { id: "rk-identidad", label: "Identidad" },
    { id: "rk-cabeceras", label: "Cabeceras" },
  ],
  wp: [
    { id: "wp-dinero", label: "Dinero" },
    { id: "wp-rareza", label: "Rareza y Pokémon" },
    { id: "wp-confianza", label: "Confianza y depósito" },
    { id: "wp-tabla", label: "Tabla" },
  ],
  ps: [{ id: "ps-retratos", label: "Retratos y documento" }],
}

const primSections = (app: AppKey): SecMeta[] => [
  ...JOB_GROUPS.map((g) => ({ id: groupSectionId(app, g.id), label: g.label })),
  ...(PRIM_EXTRAS[app] ?? []),
]

export const CHAPTERS: Chapter[] = [
  // ── Sistema · the sr-* chrome (the frame around the apps) ──────────────────
  {
    name: "Bases",
    dom: "Sistema",
    app: "sr",
    sections: [
      { id: "sr-arquitectura", label: "Dieciséis sistemas" },
      { id: "sr-matriz", label: "Matriz" },
      { id: "sr-color", label: "Color" },
      { id: "sr-tipografia", label: "Tipografía" },
      { id: "sr-geometria", label: "Geometría" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Sistema",
    app: "sr",
    sections: primSections("sr"),
  },
  // The hand-drawn glyphs (lib/smartrotom/customIcons/) — cross-app, so the
  // chapter hangs off Sistema even though each specimen stages in its app's scope.
  {
    name: "Iconos",
    dom: "Sistema",
    app: "sr",
    sections: [
      { id: "sr-iconos-inventario", label: "Inventario" },
      { id: "sr-iconos-rotom", label: "Rotom" },
      { id: "sr-iconos-rookidee", label: "Rookidee" },
      { id: "sr-iconos-genero", label: "Género" },
      { id: "sr-iconos-economia", label: "Moneda y GIF" },
    ],
  },

  // ── Starbank · sb-* ────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Starbank",
    app: "sb",
    sections: [
      { id: "sb-color", label: "Color" },
      { id: "sb-tipografia", label: "Tipografía" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Starbank",
    app: "sb",
    sections: primSections("sb"),
  },
  {
    name: "Datos",
    dom: "Starbank",
    app: "sb",
    sections: [
      { id: "sb-kpi", label: "KPI" },
      { id: "sb-graficas", label: "Gráficas" },
      { id: "sb-transacciones", label: "Transacciones" },
      { id: "sb-navegacion", label: "Segmentos y pasos" },
      { id: "sb-carga", label: "Carga y avisos" },
    ],
  },

  // ── ChatApp · ca-* ─────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "ChatApp",
    app: "ca",
    sections: [
      { id: "ca-estilos", label: "Estilos y temas" },
      { id: "ca-tintas", label: "Tintas" },
      { id: "ca-primitivas", label: "Piezas base" },
    ],
  },
  {
    name: "Mensajería",
    dom: "ChatApp",
    app: "ca",
    sections: [
      { id: "ca-burbujas", label: "Mensajes" },
      { id: "ca-contactos", label: "Fila de chat" },
      { id: "ca-redactor", label: "Redactor" },
    ],
  },

  // ── Notas · nt-* ───────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Notas",
    app: "nt",
    sections: [
      { id: "nt-color", label: "Color y temas" },
      { id: "nt-tipografia", label: "Tipografía y prosa" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Notas",
    app: "nt",
    sections: primSections("nt"),
  },

  // ── Pokédex · pk-* ─────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Pokédex",
    app: "pk",
    sections: [
      { id: "pk-color", label: "Color" },
      { id: "pk-tipografia", label: "Tipografía" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Pokédex",
    app: "pk",
    sections: primSections("pk"),
  },

  // ── MewTube · mtb-* and MewTwitch · mtw-* (two apps, two kits) ───────────────
  {
    name: "Kit",
    dom: "MewTube",
    app: "mtb",
    sections: [
      { id: "mtb-tokens", label: "Tokens" },
      { id: "mtb-botones", label: "Botones" },
      { id: "mtb-campos", label: "Campos" },
      { id: "mtb-identidad", label: "Avatares y etiquetas" },
      { id: "mtb-tarjetas", label: "Tarjetas y filas" },
      { id: "mtb-reproductor", label: "Reproductor" },
      { id: "mtb-estados", label: "Estados" },
      { id: "mtb-reglas", label: "Reglas" },
    ],
  },
  {
    name: "Kit",
    dom: "MewTwitch",
    app: "mtw",
    sections: [
      { id: "mtw-tokens", label: "Tokens" },
      { id: "mtw-botones", label: "Botones" },
      { id: "mtw-campos", label: "Campos" },
      { id: "mtw-identidad", label: "Avatares y etiquetas" },
      { id: "mtw-tarjetas", label: "Filas, lecturas y chat" },
      { id: "mtw-reproductor", label: "Reproductor" },
      { id: "mtw-estados", label: "Estados" },
      { id: "mtw-reglas", label: "Reglas" },
    ],
  },

  // ── Arcade · ar-* ──────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Arcade",
    app: "ar",
    sections: [
      { id: "ar-color", label: "Color" },
      { id: "ar-tipografia", label: "Tipografía" },
      { id: "ar-crt", label: "Capa CRT" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Arcade",
    app: "ar",
    sections: primSections("ar"),
  },
  {
    name: "Cabina",
    dom: "Arcade",
    app: "ar",
    sections: [
      { id: "ar-rarezas", label: "Rarezas" },
      { id: "ar-cabinas", label: "Cabinas" },
      { id: "ar-recompensa", label: "Recompensa" },
      { id: "ar-diferido", label: "Diferido" },
    ],
  },

  // ── Misiones · ms-* ────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Misiones",
    app: "ms",
    sections: [
      { id: "ms-color", label: "Color" },
      { id: "ms-tipografia", label: "Tipografía" },
      { id: "ms-materiales", label: "Materiales" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Misiones",
    app: "ms",
    sections: [
      { id: "ms-sellos", label: "Sellos" },
      { id: "ms-rotulos", label: "Rótulo" },
      { id: "ms-avisos", label: "Avisos" },
    ],
  },
  {
    name: "Tablón",
    dom: "Misiones",
    app: "ms",
    sections: [
      { id: "ms-papeles", label: "Papeles" },
      { id: "ms-membretes", label: "Membretes" },
      { id: "ms-botin", label: "Botín" },
      { id: "ms-superficie", label: "Superficie" },
    ],
  },

  // ── Furret Today · ft-* ────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Furret Today",
    app: "ft",
    sections: [
      { id: "ft-color", label: "Color" },
      { id: "ft-tipografia", label: "Tipografía" },
      { id: "ft-texturas", label: "Texturas y tramas" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Furret Today",
    app: "ft",
    sections: primSections("ft"),
  },
  {
    name: "Quiosco",
    dom: "Furret Today",
    app: "ft",
    sections: [
      { id: "ft-vineta", label: "Viñeta" },
      { id: "ft-portada", label: "Portada" },
      { id: "ft-articulo", label: "Artículo" },
    ],
  },
  // ── PC · the pc-* storage console ─────────────────────────────────────────
  {
    name: "Bases",
    dom: "PC",
    app: "pc",
    sections: [
      { id: "pc-color", label: "Color" },
      { id: "pc-tipografia", label: "Tipografía" },
      { id: "pc-fondos", label: "Fondos de caja" },
    ],
  },
  {
    name: "Primitivas",
    dom: "PC",
    app: "pc",
    sections: primSections("pc"),
  },
  {
    name: "Almacén",
    dom: "PC",
    app: "pc",
    sections: [
      { id: "pc-huecos", label: "Huecos" },
      { id: "pc-caja", label: "La caja" },
      { id: "pc-tipos", label: "Tipos" },
    ],
  },
  // ── Rooker · rk-* ──────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Rooker",
    app: "rk",
    sections: [
      { id: "rk-color", label: "Color y lienzos" },
      { id: "rk-acento", label: "Acento" },
      { id: "rk-tipografia", label: "Tipografía" },
      { id: "rk-geometria", label: "Geometría" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Rooker",
    app: "rk",
    sections: primSections("rk"),
  },
  {
    name: "Nido",
    dom: "Rooker",
    app: "rk",
    sections: [
      { id: "rk-reacciones", label: "Reacciones" },
      { id: "rk-acciones", label: "Barra de acciones" },
      { id: "rk-datos", label: "Datos del entrenador" },
    ],
  },

  // ── Wigglypop · wp-* ───────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Wigglypop",
    app: "wp",
    sections: [
      { id: "wp-color", label: "Color" },
      { id: "wp-tipografia", label: "Tipografía" },
      { id: "wp-geometria", label: "Geometría" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Wigglypop",
    app: "wp",
    sections: primSections("wp"),
  },

  // ── Pasaporte · ps-* ───────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Pasaporte",
    app: "ps",
    sections: [
      { id: "ps-superficies", label: "Dos superficies" },
      { id: "ps-tintas", label: "Tintas de seguridad" },
      { id: "ps-tipografia", label: "Tipografía" },
      { id: "ps-materiales", label: "Materiales" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Pasaporte",
    app: "ps",
    sections: primSections("ps"),
  },
  {
    name: "Documento",
    dom: "Pasaporte",
    app: "ps",
    sections: [
      { id: "ps-lacres", label: "Sellos y medallas" },
      { id: "ps-visados", label: "Visados y marginalia" },
      { id: "ps-acento", label: "Acento en ejecución" },
    ],
  },

  // ── Garaje · gj-* ──────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Garaje",
    app: "gj",
    sections: [
      { id: "gj-color", label: "Color" },
      { id: "gj-tipografia", label: "Tipografía" },
      { id: "gj-geometria", label: "Geometría" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Garaje",
    app: "gj",
    sections: primSections("gj"),
  },
  {
    name: "Taller",
    dom: "Garaje",
    app: "gj",
    sections: [
      { id: "gj-taller-activo", label: "Vehículo activo" },
      { id: "gj-taller-ultimo", label: "Última ubicación" },
      { id: "gj-taller-vacio", label: "Taller vacío" },
    ],
  },

  // ── GPS · gp-* ─────────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "GPS",
    app: "gp",
    sections: [
      { id: "gp-color", label: "Color" },
      { id: "gp-tipografia", label: "Tipografía" },
      { id: "gp-geometria", label: "Geometría" },
    ],
  },
  {
    name: "Primitivas",
    dom: "GPS",
    app: "gp",
    sections: primSections("gp"),
  },
  {
    name: "Itinerario",
    dom: "GPS",
    app: "gp",
    sections: [
      { id: "gp-mapa", label: "Red de ensayo" },
      { id: "gp-corte", label: "Corte y desvío" },
      { id: "gp-sinruta", label: "Sin ruta" },
    ],
  },

  // ── Gobierno · gb-* ────────────────────────────────────────────────────────
  {
    name: "Bases",
    dom: "Gobierno",
    app: "gb",
    sections: [
      { id: "gb-papel", label: "Papel y tinta" },
      { id: "gb-sello", label: "Sello y jerarquía" },
      { id: "gb-escalas", label: "Escalas" },
      { id: "gb-tramas", label: "Tramas" },
      { id: "gb-densidad", label: "Densidad" },
      { id: "gb-foco", label: "Foco" },
    ],
  },
  {
    name: "Primitivas",
    dom: "Gobierno",
    app: "gb",
    sections: primSections("gb"),
  },
  {
    name: "Red viaria",
    dom: "Gobierno",
    app: "gb",
    sections: [
      { id: "gb-red-plano", label: "Plano y leyenda" },
      { id: "gb-red-carreteras", label: "Selector de carretera" },
      { id: "gb-red-indice", label: "Índice" },
      { id: "gb-red-conexiones", label: "Conexiones" },
      { id: "gb-red-tramo", label: "Tramo" },
      { id: "gb-red-nodo", label: "Nodo" },
      { id: "gb-red-cierre", label: "Cierre" },
      { id: "gb-red-desvio", label: "Desvío" },
      { id: "gb-red-aislamiento", label: "Aislamiento" },
      { id: "gb-red-vista-plano", label: "Vista completa · Plano" },
      { id: "gb-red-vista-carreteras", label: "Vista completa · Carreteras" },
    ],
  },
  {
    name: "Señalización",
    dom: "Gobierno",
    app: "gb",
    sections: [
      { id: "gb-sen-inventario", label: "Inventario" },
      { id: "gb-sen-cartel-1", label: "Cartel de una fila" },
      { id: "gb-sen-cartel-4", label: "Cartel de cuatro filas" },
      { id: "gb-sen-vinculo", label: "Vínculo perdido" },
      { id: "gb-sen-rotonda", label: "Diagrama de rotonda" },
      { id: "gb-sen-brazo", label: "Brazo cerrado" },
      { id: "gb-sen-vista-inventario", label: "Vista completa · Inventario" },
      { id: "gb-sen-vista-carteles", label: "Vista completa · Carteles" },
      { id: "gb-sen-vista-rotondas", label: "Vista completa · Rotondas" },
    ],
  },
  {
    name: "Conservación",
    dom: "Gobierno",
    app: "gb",
    sections: [
      { id: "gb-cons-incidencia", label: "Incidencia" },
      { id: "gb-cons-obra", label: "Obra" },
      { id: "gb-cons-finalizacion", label: "Finalización con corte" },
      { id: "gb-cons-vista-incidencias", label: "Vista completa · Incidencias" },
      { id: "gb-cons-vista-obras", label: "Vista completa · Obras" },
      { id: "gb-cons-recorrido", label: "Vista completa · Recorrido" },
    ],
  },
  {
    name: "Supervisión",
    dom: "Gobierno",
    app: "gb",
    sections: [
      { id: "gb-sup-guia", label: "Guía pública" },
      { id: "gb-sup-sin-ruta", label: "Sin ruta" },
      { id: "gb-sup-historico", label: "Histórico" },
      { id: "gb-sup-detalle", label: "Detalle" },
      { id: "gb-sup-conflicto", label: "Conflicto de versión" },
      { id: "gb-sup-exportacion", label: "Exportación de ejemplo" },
      { id: "gb-sup-vista-gps", label: "Vista completa · Vista GPS" },
      { id: "gb-sup-vista-historial", label: "Vista completa · Historial" },
    ],
  },
]

export const DOMAIN_ORDER = [
  "Sistema",
  "Starbank",
  "ChatApp",
  "Notas",
  "Pokédex",
  "MewTube",
  "MewTwitch",
  "Arcade",
  "Misiones",
  "Furret Today",
  "PC",
  "Rooker",
  "Wigglypop",
  "Pasaporte",
  "Garaje",
  "GPS",
  "Gobierno",
]

// Chapter names repeat across domains ("Bases" exists once per system), so a chapter's
// identity is domain + name — not name alone.
export const chapterKey = (c: Pick<Chapter, "dom" | "name">) => `${c.dom}/${c.name}`

// ── slugs and links ─────────────────────────────────────────────────────────
// `?c=<chapter slug>&s=<anchor id>` is the whole URL state. Slugs derive from the chapter
// names, so renaming a chapter breaks links to it (ask-first).
const slugNorm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
export const chapterSlug = (c: Pick<Chapter, "dom" | "name">) =>
  slugNorm(`${c.dom} ${c.name}`).trim().replace(/\s+/g, "-")
export const chapterBySlug = (slug: string | null | undefined): Chapter | undefined =>
  slug ? CHAPTERS.find((c) => chapterSlug(c) === slug) : undefined
/** Accepts a chapter, its slug, or its legacy `dom/name` key. */
export const chapterOf = (c: Pick<Chapter, "dom" | "name"> | string | null | undefined): Chapter | undefined =>
  typeof c === "string" ? (chapterBySlug(c) ?? CHAPTERS.find((x) => chapterKey(x) === c)) : c ? CHAPTERS.find((x) => x.dom === c.dom && x.name === c.name) : undefined
export const chapterHref = (chapter: Pick<Chapter, "dom" | "name"> | string, anchor?: string | null) => {
  const ch = chapterOf(chapter)
  return `?c=${ch ? chapterSlug(ch) : String(chapter)}${anchor ? `&s=${encodeURIComponent(anchor)}` : ""}`
}
/** The Primitivas chapter of an app, or undefined when it has none. */
export const primitivasOf = (app: AppKey) => CHAPTERS.find((c) => c.app === app && c.name === "Primitivas")

// ── coverage ────────────────────────────────────────────────────────────────
// Absent = the app's Primitivas chapter has a specimen at jobAnchor(app, job).
// string = gap: the kit has no component for the job (one short Spanish clause).
// {c, s} = explicit target, for chapters that keep their own order (Misiones, MewTube, MewTwitch).
export type Coverage = string | { c: string; s: string }
export const COVERAGE: Record<AppKey, Partial<Record<JobId, Coverage>>> = {
  sr: {
    campos: "ninguna pantalla del chrome tiene campos: ajustes usa SrSegmented",
    progreso: "ninguna pantalla del chrome muestra progreso: la carga usa el spinner Loading",
  },
  sb: {},
  ca: {
    paneles: "InfoPanel monta sus bloques con clases bg-ca-panel sueltas",
    avisos: "los avisos son toasts de react-toastify",
    progreso: "ninguna pantalla lo necesita: la carga usa Skeleton",
  },
  nt: {
    campos: "búsqueda y diálogos usan <input> sueltos con clases nt-*",
    seleccion: "el orden se elige con un ContextMenu desde un botón de la lista",
    paneles: "ContextPanel es un aside propio con bg-nt-bg-2",
    progreso: "ninguna pantalla lo usa: el guardado es un punto que pulsa",
    vacio: "usa texto con icono en línea; la carga es un texto, sin spinner",
  },
  pk: {
    paneles: "las fichas usan las superficies .dex-panel de DexHomeStyles",
    dialogo: "usa un <dialog> nativo propio, en GoalsCard",
    avisos: "usa el aviso local .dex-toast de DexChromeStyles",
    progreso: "Inicio muestra «Tu Pokédex» con el siguiente hito, los mismos de Progreso",
    vacio: "usa ScreenMessage y los esqueletos .dex-skel",
  },
  ar: { avisos: "las pantallas usan párrafos role=alert, sin componente propio" },
  ft: { progreso: "ReadingProgress dibuja su barra con un div propio" },
  pc: {},
  rk: { paneles: "RightRail usa un Box local con rounded-rk y bg-rk-card" },
  wp: {},
  ps: {
    campos: "ninguna pantalla lo necesita: Field de Carne solo muestra datos",
    seleccion: "ninguna pantalla lo necesita: se navega por capítulos del libro",
    paneles: "la hoja es reglada, con filetes de tinta: las únicas cajas son objetos (el carné, la foto)",
    avisos: "el libro no lanza avisos: los fallos se dicen en la propia hoja, con un botón de reintento",
  },
  ms: {
    variantes: "los botones son clases .ms-btn sobre el papel, sin componente propio",
    tamanos: "los botones tienen una sola altura: ninguna pantalla pide otra",
    estados: "los botones son clases .ms-btn: desactivado es borde discontinuo",
    cargando: "los botones no tienen carga: ninguna acción espera una respuesta",
    campos: "la búsqueda es un SearchField suelto dentro de BoardFilters",
    seleccion: "las fichas de estado son botones .ms-colg dentro de BoardFilters",
    etiquetas: { c: "Misiones/Primitivas", s: "ms-sellos" },
    paneles: { c: "Misiones/Tablón", s: "ms-papeles" },
    dialogo: "QuestLetter es un overlay role=dialog propio",
    avisos: { c: "Misiones/Primitivas", s: "ms-avisos" },
    progreso: "el progreso son pips y una cifra dentro de cada papel",
    vacio: { c: "Misiones/Primitivas", s: "ms-avisos" },
  },
  mtb: {
    variantes: { c: "MewTube/Kit", s: "mtb-botones" },
    tamanos: { c: "MewTube/Kit", s: "mtb-botones" },
    estados: { c: "MewTube/Kit", s: "mtb-botones" },
    cargando: "los botones no tienen carga: ninguna acción espera una respuesta",
    campos: { c: "MewTube/Kit", s: "mtb-campos" },
    seleccion: "el kit no tiene casillas ni chips: filtrar es navegar a otra vista",
    etiquetas: { c: "MewTube/Kit", s: "mtb-identidad" },
    paneles: { c: "MewTube/Kit", s: "mtb-tarjetas" },
    dialogo: "ninguna pantalla abre un diálogo",
    avisos: "un fallo es un StatePanel con su código, no un aviso suelto",
    progreso: { c: "MewTube/Kit", s: "mtb-reproductor" },
    vacio: { c: "MewTube/Kit", s: "mtb-estados" },
  },
  gj: {
    campos: "solo existe la selección de plaza: Garaje no tiene campos de texto",
    dialogo: "marcar y quitar son reversibles y no piden confirmación",
    progreso: "no hay progreso medible: la lista de vehículos es carga indeterminada",
  },
  gp: {
    dialogo: "un cambio de ruta sustituye a la anterior sin preguntar: no hay diálogo de confirmación",
    progreso: "solo hay carga indeterminada: no se inventa porcentaje",
  },
  gb: {},
  mtw: {
    variantes: { c: "MewTwitch/Kit", s: "mtw-botones" },
    tamanos: { c: "MewTwitch/Kit", s: "mtw-botones" },
    estados: { c: "MewTwitch/Kit", s: "mtw-botones" },
    cargando: "los botones no tienen carga: ninguna acción espera una respuesta",
    campos: { c: "MewTwitch/Kit", s: "mtw-campos" },
    seleccion: { c: "MewTwitch/Kit", s: "mtw-botones" },
    etiquetas: { c: "MewTwitch/Kit", s: "mtw-identidad" },
    paneles: { c: "MewTwitch/Kit", s: "mtw-tarjetas" },
    dialogo: "ninguna pantalla abre un diálogo",
    avisos: "un fallo es un StatePanel con su código, no un aviso suelto",
    progreso: { c: "MewTwitch/Kit", s: "mtw-tarjetas" },
    vacio: { c: "MewTwitch/Kit", s: "mtw-estados" },
  },
}

/** Where a job's specimen lives for an app: a link target, or the gap reason. */
export function jobTarget(app: AppKey, job: JobId): { chapter: Chapter; anchor: string } | { gap: string } {
  const cov = COVERAGE[app][job]
  if (typeof cov === "string") return { gap: cov }
  if (cov) {
    const chapter = CHAPTERS.find((c) => chapterKey(c) === cov.c)
    if (chapter) return { chapter, anchor: cov.s }
  }
  const chapter = primitivasOf(app)
  return chapter ? { chapter, anchor: jobAnchor(app, job) } : { gap: "sin capítulo de primitivas" }
}

export const DOMAINS = DOMAIN_ORDER.map((name) => ({
  name,
  chapters: CHAPTERS.filter((c) => c.dom === name),
})).filter((d) => d.chapters.length > 0)

// One-line framing per system, shown under the domain in the sidebar rail.
export const DOMAIN_META: Record<string, { ns: string; note: string }> = {
  Sistema: { ns: "sr-*", note: "Chrome — el marco alrededor de las apps" },
  Starbank: { ns: "sb-*", note: "Fintech azul · claro y oscuro" },
  ChatApp: { ns: "ca-*", note: "Mensajería · claro/oscuro real" },
  Notas: { ns: "nt-*", note: "Notas enlazadas · oscuro por defecto" },
  Pokédex: { ns: "pk-*", note: "Gaming · oscuro" },
  MewTube: { ns: "mtb-*", note: "Vídeo · rosa sobre berenjena, oscuro" },
  MewTwitch: { ns: "mtw-*", note: "Directos · pizarra fría, morado solo para selección" },
  Arcade: { ns: "ar-*", note: "Synthwave CRT · oscuro, cinco neones" },
  Misiones: { ns: "ms-*", note: "Taberna · pergamino y cera, oscuro" },
  "Furret Today": { ns: "ft-*", note: "Revista pop · papel de periódico, claro" },
  PC: { ns: "pc-*", note: "Consola de almacenamiento · pizarra y cristal, oscuro" },
  Rooker: { ns: "rk-*", note: "El nido social · tres lienzos, seis acentos" },
  Wigglypop: { ns: "wp-*", note: "Mercado burbuja · rosa globo y verde azulado dinero, claro" },
  Garaje: { ns: "gj-*", note: "Taller de pueblo · papel crema y tinta azul noche, amarillo de acción" },
  GPS: { ns: "gp-*", note: "Plano de carreteras · papel y tinta azul petróleo, violeta de ruta" },
  Gobierno: { ns: "gb-*", note: "Boletín oficial · papel cálido, tinta y sello institucional" },
  Pasaporte: { ns: "ps-*", note: "Documento de estado · lienzo fijo: azul noche y papel crema en una raíz" },
}
