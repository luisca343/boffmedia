"use client"

import * as React from "react"
import { JobGap, Sample, Section } from "../showcase-shared"
import {
  Button,
  ContextMenu,
  Icon,
  IconButton,
  Kbd,
  MiniTag,
  MODAL_PANEL,
  Overlay,
  ToastHost,
  Tooltip,
  toast,
  type MenuState,
} from "../../../notas/_components/ui"
import { NotesThemeProvider } from "../../../notas/_hooks/useNotesTheme"
import { COLOR_KEYS } from "../../../notas/_utils/colors"
// The accent picker left Notas (Rotulador); the legacy --nt-accent override is still demoed here.
const ACCENT_OPTIONS = ["#f97316", "#3b82f6", "#d946ef", "#10b981"]

type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad"
const VARIANTS: Variant[] = ["accent", "neutral", "soft", "ghost", "bad"]
const VARIANT_LABEL: Record<Variant, string> = {
  accent: "Acento",
  neutral: "Neutro",
  soft: "Suave",
  ghost: "Fantasma",
  bad: "Destructivo",
}

// The provider keeps its hex-to-triplet converter private; --nt-accent is an RGB triplet.
function triplet(hex: string): string {
  const n = parseInt(hex.replace("#", ""), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

const TAG_LABELS: Record<string, string> = {
  primary: "proyecto",
  secondary: "referencia",
  accent: "idea",
  success: "hecho",
  warning: "revisar",
  error: "bloqueado",
  info: "lectura",
}

type BtnState = "Reposo" | "Cargando" | "Desactivado"

function Botones({ states = ["Reposo", "Cargando", "Desactivado"] }: { states?: readonly BtnState[] }) {
  return (
    <div className="grid w-full gap-3">
      {states.map((state) => (
        <div key={state} className="flex flex-wrap items-center gap-2.5">
          <span className="w-24 flex-none font-nt-mono text-[0.6875rem] text-nt-fg-subtle">{state}</span>
          {VARIANTS.map((variant) => (
            <Button
              key={variant}
              variant={variant}
              loading={state === "Cargando"}
              disabled={state === "Desactivado"}
            >
              {variant === "accent" && <Icon name="plus" size={15} />}
              {VARIANT_LABEL[variant]}
            </Button>
          ))}
        </div>
      ))}
    </div>
  )
}

function Tamanos() {
  return (
    <>
      <Button variant="accent" size="sm">
        Pequeño · 28
      </Button>
      <Button variant="accent" size="md">
        Medio · 36
      </Button>
      <Button variant="accent" size="lg">
        Grande · 44
      </Button>
      <span className="mx-1 h-6 w-px bg-nt-border" />
      <Button variant="neutral" size="sm" iconOnly aria-label="Buscar">
        <Icon name="search" size={15} />
      </Button>
      <Button variant="neutral" size="md" iconOnly aria-label="Buscar">
        <Icon name="search" size={16} />
      </Button>
      <Button variant="neutral" size="lg" iconOnly aria-label="Buscar">
        <Icon name="search" size={18} />
      </Button>
    </>
  )
}

function IconButtons() {
  return (
    <>
      {(["sm", "md", "lg"] as const).map((size) => (
        <IconButton key={size} size={size} aria-label={`Buscar (${size})`}>
          <Icon name="search" size={size === "lg" ? 18 : 16} />
        </IconButton>
      ))}
      <IconButton active aria-label="Fijar">
        <Icon name="pin" size={16} />
      </IconButton>
      <IconButton disabled aria-label="Más">
        <Icon name="more-v" size={16} />
      </IconButton>
    </>
  )
}

function Acentos() {
  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
      {ACCENT_OPTIONS.map((hex) => (
        <div
          key={hex}
          className="flex flex-col items-start gap-2 rounded-nt-md border border-nt-border bg-nt-panel p-3"
          style={{ ["--nt-accent" as string]: triplet(hex), ["--nt-accent-fg" as string]: triplet(hex) }}
        >
          <Button variant="accent">Nueva nota</Button>
          <span className="font-nt-mono text-[0.6875rem] text-nt-fg-subtle">{hex}</span>
        </div>
      ))}
    </div>
  )
}

function Ayudas() {
  const [menu, setMenu] = React.useState<MenuState | null>(null)

  // The real invocation: a row raises the menu at the pointer (NoteList.tsx), so the
  // coordinates are viewport coordinates and the panel is portaled to <body>.
  const open = (e: React.MouseEvent) => {
    e.preventDefault()
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { icon: "pencil", label: "Renombrar" },
        { icon: "pin", label: "Fijar arriba" },
        { icon: "copy", label: "Duplicar" },
        { sep: true },
        { icon: "trash", label: "Mover a la papelera", danger: true },
      ],
    })
  }

  return (
    <>
      <Tooltip label="Buscar en las notas">
        <IconButton aria-label="Buscar">
          <Icon name="search" size={16} />
        </IconButton>
      </Tooltip>
      <Tooltip label="Historial de versiones" side="top">
        <IconButton aria-label="Historial">
          <Icon name="history" size={16} />
        </IconButton>
      </Tooltip>

      <div
        onContextMenu={open}
        className="ml-2 flex cursor-context-menu items-center gap-2.5 rounded-nt-md border border-nt-border bg-nt-panel px-3 py-[0.6875rem] text-[0.84375rem] text-nt-fg"
      >
        <Icon name="file-text" size={15} className="text-nt-fg-subtle" />
        Arquitectura de Notas
        <span className="ml-2 text-[0.6875rem] text-nt-fg-subtle">clic derecho</span>
        <IconButton aria-label="Acciones" onClick={open}>
          <Icon name="more" size={15} />
        </IconButton>
      </div>

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </>
  )
}

function Dialogo() {
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <Button variant="accent" onClick={() => setOpen(true)}>
        <Icon name="zap" size={15} />
        Captura rápida
      </Button>

      {open && (
        <Overlay onClose={() => setOpen(false)} label="Captura rápida">
          <div className={`${MODAL_PANEL} mt-[16vh] w-[33.75rem] max-w-[92vw]`}>
            <div className="flex items-center gap-2.5 border-b border-nt-border px-4 py-3">
              <Icon name="zap" size={16} className="text-nt-accent-fg" />
              <span className="flex-1 text-[0.875rem] font-[550] text-nt-fg">Captura rápida</span>
              <Kbd>Esc</Kbd>
            </div>
            <div className="px-4 py-5 text-[0.84375rem] leading-[1.6] text-nt-fg-muted">
              Ejemplo de panel: la captura real necesita el estado de la app. El hijo aporta su propio panel con{" "}
              <code className="font-nt-mono text-[0.75rem] text-nt-accent-fg">MODAL_PANEL</code>; el{" "}
              <code className="font-nt-mono text-[0.75rem] text-nt-accent-fg">Overlay</code> pone el velo, el foco
              atrapado, el Escape y el cierre por clic fuera.
            </div>
            <div className="flex justify-end gap-2 border-t border-nt-border bg-nt-panel-2 px-4 py-3">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button
                variant="accent"
                onClick={() => {
                  setOpen(false)
                  toast("Nota creada")
                }}
              >
                Crear
              </Button>
            </div>
          </div>
        </Overlay>
      )}
    </>
  )
}

function Avisos() {
  return (
    <>
      <Button variant="ghost" onClick={() => toast("Nota guardada")}>
        Aviso · éxito
      </Button>
      <Button variant="ghost" onClick={() => toast("Sincronizando el grafo…", "info")}>
        Aviso · info
      </Button>
      <Button variant="ghost" onClick={() => toast("La nota tiene cambios sin guardar", "warn")}>
        Aviso · alerta
      </Button>
      <Button variant="ghost" onClick={() => toast("No se pudo guardar", "error")}>
        Aviso · error
      </Button>

      {/* Fixed to the viewport corner but NOT portaled: it must sit inside a `.nt-app`
          root or its tokens have nothing to resolve against. */}
      <ToastHost />
    </>
  )
}

export function NtPrimitivasChapter() {
  return (
    // Overlay and ContextMenu portal to <body> and re-theme themselves with
    // `ThemedLayer`, which reads the notes theme context — without this provider they
    // throw on mount. It also means the portaled layers follow the user's saved tweaks
    // (localStorage `nt-tweaks`), not the theme of the specimen that opened them.
    <NotesThemeProvider>
      <Section
        id="nt-botones"
        kicker="Primitivas"
        title="Botones"
        lead={
          <>
            Cinco variantes: <code>accent</code> (relleno con el acento que elija el usuario y tinta oscura encima),{" "}
            <code>neutral</code>, <code>soft</code>, <code>ghost</code> y <code>bad</code>, que se lee como destructivo
            sin pasar el ratón. Tres alturas fijas, 28, 36 y 44, con <code>iconOnly</code> como cuadrado a la misma
            altura. Cargando mantiene el ancho y desactivado baja al 50 %. <code>IconButton</code> es la pieza del
            chrome (barras, cabeceras, herramientas) y tiene estado <code>active</code>.
          </>
        }
      >
        <Sample
          job="variantes"
          title="Variantes · oscuro"
          code="variant"
          app="nt"
          note="Las cinco variantes en reposo."
        >
          <Botones states={["Reposo"]} />
        </Sample>
        <Sample
          job="tamanos"
          title="Tamaños"
          code="size sm · md · lg"
          app="nt"
          note="Altura fija de 28, 36 y 44 píxeles. Con iconOnly el botón es un cuadrado del mismo lado."
        >
          <Tamanos />
        </Sample>
        <Sample
          job="estados"
          title="Estados"
          code="rest · disabled"
          app="nt"
          note="Tab o cursor para ver foco y hover. El foco del teclado lo dibuja la raíz de la app, no el botón. El botón no tiene estado pulsado; IconButton sí tiene active."
        >
          <Botones states={["Reposo", "Desactivado"]} />
        </Sample>
        <Sample
          job="cargando"
          title="Cargando"
          code="loading"
          app="nt"
          note="loading conserva el ancho del botón y bloquea el clic."
        >
          <Botones states={["Cargando"]} />
        </Sample>
        <Sample
          title="Variantes · claro"
          code='data-theme="light"'
          app="nt"
          theme="light"
          note={
            <>
              El mismo componente, con sus tres estados. El relleno no cambia con el tema: sigue al acento, y la tinta
              oscura (<code>nt-on-accent</code>) se mantiene en claro y en oscuro.
            </>
          }
        >
          <Botones />
        </Sample>
        <Sample
          title="IconButton"
          code="<IconButton size>"
          app="nt"
          note="Cuadrados de 28, 36 (por defecto) y 44, después activo y desactivado."
        >
          <IconButtons />
        </Sample>
        <Sample
          title="Sobre los cuatro acentos"
          code="--nt-accent"
          app="nt"
          note="La tinta #1f0d02 da entre 5,1 y 7,4 de contraste sobre naranja, azul, fucsia y esmeralda, así que el relleno sigue al acento sin cambiar de etiqueta."
        >
          <Acentos />
        </Sample>
      </Section>

      <Section
        id="nt-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Notas escribe en el editor y no tiene campos ni selectores propios: la selección se hace sobre las etiquetas y las filas de la lista."
      >
        <JobGap app="nt" job="campos" />
        <JobGap app="nt" job="seleccion" />
      </Section>

      <Section
        id="nt-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead={
          <>
            <code>MiniTag</code> es el único patrón de etiqueta: el tono al 14 % de fondo y, encima, el mismo tono oscurecido en claro y aclarado en oscuro hasta leerse a 4,5:1.
            El color llega como clave de categoría y se resuelve a un triplete RGB en estilo en línea, porque Tailwind
            no puede expresar un tinte arbitrario. <code>Kbd</code> es su vecino silencioso: la tecla. Notas no tiene
            panel ni tarjeta.
          </>
        }
      >
        <Sample
          job="etiquetas"
          title="Etiquetas"
          code="<MiniTag>"
          app="nt"
          note={
            <>
              Las siete claves de <code>_utils/colors.ts</code>. Con <code>onClick</code> la etiqueta es un botón;
              <code> removable</code> añade un botón de quitar con nombre accesible y 24 píxeles de área, y expone{" "}
              <code>onRemove</code>. Sin <code>onClick</code> no es interactiva.
            </>
          }
        >
          {COLOR_KEYS.map((key) => (
            <MiniTag key={key} label={TAG_LABELS[key] ?? key} color={key} />
          ))}
          <MiniTag label="clicable" color="primary" onClick={() => toast("Filtrar por etiqueta", "info")} />
          <MiniTag label="borrable" color="secondary" removable onRemove={() => toast("Etiqueta quitada", "info")} />
        </Sample>

        <JobGap app="nt" job="paneles" />

        <Sample title="Teclas" code="<Kbd>" app="nt">
          <span className="flex items-center gap-2 text-[0.8125rem] text-nt-fg-muted">
            Paleta de comandos <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </span>
          <span className="flex items-center gap-2 text-[0.8125rem] text-nt-fg-muted">
            Captura rápida <Kbd>⌘</Kbd>
            <Kbd>⇧</Kbd>
            <Kbd>N</Kbd>
          </span>
          <span className="flex items-center gap-2 text-[0.8125rem] text-nt-fg-muted">
            Cerrar <Kbd>Esc</Kbd>
          </span>
        </Sample>
      </Section>

      <Section
        id="nt-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead={
          <>
            <code>Overlay</code> se apoya en el modal compartido (portal, <code>role=dialog</code>, foco atrapado y
            restaurado, Escape, sin scroll de fondo) y exige un nombre accesible en <code>label</code>. El panel lo trae
            el hijo con la cadena <code>MODAL_PANEL</code>. Los avisos van por un bus a nivel de módulo: cualquier
            componente llama a <code>toast()</code> sin pasar props y un único <code>ToastHost</code>, que es una región
            de estado, los pinta.
          </>
        }
      >
        <Sample
          job="dialogo"
          title="Overlay"
          code="<Overlay label> · MODAL_PANEL"
          app="nt"
          note={
            <>
              Ojo con lo portado: <code>Overlay</code> y <code>ContextMenu</code> cuelgan de <code>body</code>, fuera de
              la raíz <code>.nt-app</code>, así que sus tokens no resolverían. Por eso se re-envuelven en una capa
              temática que reinyecta la clase de la app, el <code>data-theme</code> y el acento en tiempo de ejecución.
            </>
          }
        >
          <Dialogo />
        </Sample>
        <Sample
          job="avisos"
          title="Avisos"
          code="toast() · <ToastHost>"
          app="nt"
          note={
            <>
              <code>ToastHost</code> no está portado: es <code>position:fixed</code> dentro de la raíz, y se lee como
              región de estado.
            </>
          }
        >
          <Avisos />
        </Sample>
      </Section>

      <Section
        id="nt-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="Notas no tiene indicador de progreso ni estado vacío o de carga propios."
      >
        <JobGap app="nt" job="progreso" />
        <JobGap app="nt" job="vacio" />
      </Section>

      <Section
        id="nt-ayudas"
        kicker="Notas"
        title="Tooltip y menú"
        lead={
          <>
            Ayudas de puntero y de teclado. <code>Tooltip</code> es local (se posiciona sobre su hijo, sin portal), se
            abre con el ratón y con el foco, y se cierra con Escape. <code>ContextMenu</code> se dibuja en coordenadas
            de viewport, portado a <code>body</code>: enfoca su primer ítem, se recorre con las flechas y devuelve el
            foco al cerrarse con Escape.
          </>
        }
      >
        <Sample
          title="Tooltip y menú contextual"
          code="<Tooltip> · <ContextMenu>"
          app="nt"
          note={
            <>
              El menú se abre con clic derecho sobre la fila (como en la lista de notas) o con el botón de tres
              puntos. Sus ítems son datos: <code>{"{ icon, label, onClick, danger, sep }"}</code>.
            </>
          }
        >
          <Ayudas />
        </Sample>
      </Section>
    </NotesThemeProvider>
  )
}
