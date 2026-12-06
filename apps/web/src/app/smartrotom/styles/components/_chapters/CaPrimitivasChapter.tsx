"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { JobGap, Sample, Section } from "../showcase-shared"
import {
  Avatar,
  Button,
  Chip,
  CountBadge,
  Dots,
  Field,
  Icon,
  IconButton,
  MiniButton,
  Modal,
  ModalFoot,
  PopItem,
  Popover,
  Presence,
  SearchBox,
  Skeleton,
  Toggle,
  type PresenceStatus,
} from "../../../chatapp/_components/ui"

const HEAD = "069a79f4-44e9-4726-a5be-fca90e38aaf5"
const mcHead = (uuid: string) => `https://mc-heads.net/avatar/${uuid}`

// Every primitive resolves `--ca-*` from its `.ca-app` root, so the same tree mounted
// under two roots is the cheapest possible proof that the system really themes.
function ThemePair({ children, stack }: { children: React.ReactNode; stack?: boolean }) {
  return (
    // `stack` drops to one column per theme. The Modal panel is a fixed `w-[28.75rem]`, so
    // in a side-by-side half-column it overflows the stage and gets clipped — anything
    // wider than ~440px has to stack.
    <div className={cn("grid w-full grid-cols-1", !stack && "lg:grid-cols-2")}>
      {(["light", "dark"] as const).map((t) => (
        <div key={t} className="ca-app min-w-0 bg-ca-panel p-[1.375rem] font-ca text-ca-50 antialiased" data-theme={t}>
          <div className="mb-4 font-ca-mono text-[0.6875rem] uppercase tracking-[0.16em] text-ca-meta">
            {t === "light" ? "Claro" : "Oscuro"}
          </div>
          <div className="flex flex-wrap items-center gap-4">{children}</div>
        </div>
      ))}
    </div>
  )
}

const BUTTON_VARIANTS = [
  ["accent", "Enviar"],
  ["neutral", "Copiar"],
  ["soft", "Responder"],
  ["ghost", "Cancelar"],
  ["bad", "Borrar chat"],
] as const

const PRESENCES: readonly (readonly [PresenceStatus, string])[] = [
  ["online", "En línea"],
  ["ingame", "Jugando"],
  ["offline", "Desconectado"],
] as const

export function CaPrimitivasChapter() {
  const [q, setQ] = React.useState("")
  const [notif, setNotif] = React.useState(false)
  const [sound, setSound] = React.useState(false)
  const [pop, setPop] = React.useState(true)
  const [modal, setModal] = React.useState(false)

  return (
    <>
      <Section
        id="ca-botones"
        kicker="Primitivas"
        title="Botones"
        lead="Cuatro formas para cuatro trabajos: Button (a tres tamaños) para las acciones, MiniButton como atajo de Button pequeño para las tarjetas, IconButton para el chrome (cabeceras, redactor) y Chip para filtrar. Todos beben del acento, así que todos se repintan cuando cambia."
      >
        <Sample
          app="ca"
          job="variantes"
          title="Variantes"
          code="variant"
          padded={false}
          note={
            <>
              Cinco variantes: <code>accent</code> rellena con el acento profundo (etiqueta blanca ≥4,5:1 en los ocho
              acentos), <code>neutral</code> es la acción secundaria, <code>soft</code> un tinte de acento,{" "}
              <code>ghost</code> solo texto y <code>bad</code> la destructiva (trazo y etiqueta rojos en reposo). Con{" "}
              <code>href</code> renderiza un <code>next/link</code> en vez de un <code>button</code>.
            </>
          }
        >
          <ThemePair stack>
            <div className="flex w-full flex-wrap items-center gap-3">
              {BUTTON_VARIANTS.map(([variant, label]) => (
                <Button key={variant} variant={variant}>
                  <Icon name="send" size={16} /> {label}
                </Button>
              ))}
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          job="tamanos"
          title="Tamaños"
          code="size sm · md · lg"
          padded={false}
          note="Píldora a tres alturas fijas: sm 32, md 40 (por defecto) y lg 48 px. El campo de al lado mide lo mismo que el botón mediano."
        >
          <ThemePair stack>
            <div className="flex w-full flex-wrap items-center gap-3">
              <Button size="sm">Pequeño 32</Button>
              <Button size="md">Mediano 40</Button>
              <Button size="lg">Grande 48</Button>
              <div className="w-full max-w-[12rem]">
                <Field placeholder="Campo 40" />
              </div>
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          job="estados"
          title="Estados"
          code="rest · disabled"
          padded={false}
          note="Tab o cursor para ver foco y hover. El botón de ChatApp no tiene estado pulsado (IconButton y Chip sí tienen active). disabled es siempre opacidad 0,5."
        >
          <ThemePair stack>
            <div className="flex w-full flex-col gap-3">
              {BUTTON_VARIANTS.map(([variant, label]) => (
                <div key={variant} className="flex flex-wrap items-center gap-3">
                  <Button variant={variant}>{label}</Button>
                  <Button variant={variant} disabled>
                    {label}
                  </Button>
                </div>
              ))}
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          job="cargando"
          title="Cargando"
          code="loading"
          padded={false}
          note="Con loading la etiqueta sigue en el flujo, invisible, y el ancho no se mueve."
        >
          <ThemePair stack>
            <div className="flex w-full flex-wrap items-center gap-3">
              {BUTTON_VARIANTS.map(([variant, label]) => (
                <Button key={variant} variant={variant} loading>
                  {label}
                </Button>
              ))}
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          title="MiniButton"
          code="accent · grow"
          padded={false}
          note={
            <>
              Envoltorio fino sobre <code>Button size=&quot;sm&quot;</code> (<code>accent</code> o <code>neutral</code>); el código
              nuevo usa Button directamente. Por defecto <code>grow</code> está activo y las acciones se reparten el ancho de la tarjeta (así van en las
              burbujas de ubicación y documento). Aquí se muestran con <code>grow={"{false}"}</code> para verlas a su
              tamaño natural.
            </>
          }
        >
          <ThemePair>
            <MiniButton grow={false}>
              <Icon name="copy" size={14} /> Copiar
            </MiniButton>
            <MiniButton grow={false} accent>
              <Icon name="plus" size={14} /> Añadir waypoint
            </MiniButton>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          title="IconButton"
          code="icon · size · active"
          padded={false}
          note="Redondo, sin etiqueta: el title es también su aria-label. Tres cuadrados, sm 32, md 40 (por defecto) y lg 48, con la prop size: nunca con alturas en className. En estado activo pasa a un fondo de acento al 14 %."
        >
          <ThemePair>
            <IconButton icon="search" title="Buscar" />
            <IconButton icon="phone" iconSize={18} title="Llamar" />
            <IconButton icon="video" iconSize={20} title="Videollamada" />
            <IconButton icon="paperclip" title="Adjuntar" active />
            <IconButton icon="more" title="Más" />
            <IconButton icon="x" size="sm" iconSize={16} title="Cerrar pequeño" />
            <IconButton icon="x" size="lg" iconSize={22} title="Cerrar grande" />
            <IconButton icon="phone" iconSize={18} title="Llamar (desactivado)" disabled />
          </ThemePair>
        </Sample>

      </Section>

      <Section
        id="ca-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Tres entradas y un filtro: Field para escribir un nombre, SearchBox para filtrar, Toggle para un ajuste y Chip para elegir una vista. El foco con teclado dibuja siempre el contorno ca-focus del root .ca-app, derivado del acento."
      >
        <Sample
          app="ca"
          job="campos"
          title="Field"
          code="input"
          padded={false}
          note="Entrada rellena de 40 px con subrayado de acento (Material clásico), a la altura del Button mediano. Con el foco de teclado el subrayado se engrosa y se muestra el contorno del root. Es un input sin estado propio: pásale value/onChange o defaultValue."
        >
          <ThemePair>
            <div className="w-full max-w-[18.75rem]">
              <Field defaultValue="Equipo Wingull" />
            </div>
            <div className="w-full max-w-[18.75rem]">
              <Field placeholder="Nombre del grupo…" />
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          job="seleccion"
          title="Toggle"
          code="on · onClick · aria-label · disabled"
          padded={false}
          note="Interruptor de 42×24. Acepta aria-label o aria-labelledby como nombre accesible (aquí lo da el label envolvente) y disabled."
        >
          <ThemePair>
            <div className="flex w-full max-w-[20rem] flex-col gap-3">
              <label className="flex items-center gap-3 text-[0.90625rem] text-ca-100">
                <Toggle on={notif} onClick={() => setNotif((s) => !s)} />
                Notificaciones
              </label>
              <label className="flex items-center gap-3 text-[0.90625rem] text-ca-100">
                <Toggle on={sound} onClick={() => setSound((s) => !s)} />
                Sonido de mensaje
              </label>
              <label className="flex items-center gap-3 text-[0.90625rem] text-ca-100">
                <Toggle on disabled />
                Desactivado
              </label>
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          title="SearchBox"
          code="value · onChange · right"
          padded={false}
          note={
            <>
              Controlado, de 40 px. El slot <code>right</code> aloja la pista de teclado o el botón de limpiar. Al enfocar, el
              borde y la sombra pasan al acento y el contorno del root queda a la vista.
            </>
          }
        >
          <ThemePair>
            <SearchBox
              value={q}
              onChange={setQ}
              placeholder="Buscar o empezar un chat"
              className="w-full max-w-[20rem]"
              right={
                q ? (
                  <button
                    type="button"
                    onClick={() => setQ("")}
                    aria-label="Limpiar"
                    className="grid h-5 w-5 flex-none place-items-center rounded-full text-ca-500 hover:text-ca-100"
                  >
                    <Icon name="x" size={14} />
                  </button>
                ) : (
                  <kbd className="flex-none font-ca-mono text-[0.6875rem] text-ca-meta">⌘K</kbd>
                )
              }
            />
          </ThemePair>
        </Sample>

        <Sample app="ca" title="Chip" code="active · badge" padded={false}>
          <ThemePair>
            <Chip active>Todos</Chip>
            <Chip>No leídos</Chip>
            <Chip badge={3}>Grupos</Chip>
            <Chip>Favoritos</Chip>
          </ThemePair>
        </Sample>
      </Section>

      <Section
        id="ca-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="ChatApp no tiene panel ni tarjeta: el contenido va en burbujas y listas. Para etiquetar sólo hay el contador de no leídos."
      >
        <Sample
          app="ca"
          job="etiquetas"
          title="CountBadge"
          code="count"
          padded={false}
          note="Píldora de acento con el texto en on-accent. No trunca: un 1200 se ensancha, porque el diseño prefiere un número honesto a un 99+."
        >
          <ThemePair>
            <CountBadge count={1} />
            <CountBadge count={12} />
            <CountBadge count={99} />
            <CountBadge count={1200} />
          </ThemePair>
        </Sample>


        <JobGap app="ca" job="paneles" />
      </Section>

      <Section
        id="ca-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="Dos capas flotantes: el Modal se monta en un portal sobre el body (fixed, con el root .ca-app propio para heredar el tema) y el Popover es absolute y vive pegado a su disparador. ChatApp no tiene aviso propio."
      >
        <Sample
          app="ca"
          job="dialogo"
          title="Modal + ModalFoot"
          code="title · icon · wide · foot"
          padded={false}
          note={
            <>
              El Modal real, cerrado hasta que lo abres. Se monta en un portal sobre el body con{" "}
              <code>fixed inset-0</code> (lo aporta el <code>ModalShell</code> compartido), atrapa el foco, se cierra con
              clic fuera o con Escape y devuelve el foco a este botón. Se pinta con el tema de la plataforma, no con el de
              la mitad del par; por eso hay un único escenario y un único disparador, y nunca se abren dos a la vez.
            </>
          }
        >
          <div className="ca-app grid min-h-[11rem] w-full place-items-center bg-ca-panel p-[1.375rem] font-ca text-ca-50 antialiased">
            <Button variant="accent" onClick={() => setModal(true)}>
              Abrir modal
            </Button>
          </div>
          {modal && (
            <Modal
              title="Ajustes"
              icon="settings"
              onClose={() => setModal(false)}
              foot={
                <ModalFoot>
                  <Button variant="ghost" onClick={() => setModal(false)}>
                    Cancelar
                  </Button>
                  <Button variant="accent" onClick={() => setModal(false)}>
                    Guardar
                  </Button>
                </ModalFoot>
              }
            >
              <div className="flex flex-col gap-4">
                <Field defaultValue="Equipo Wingull" />
                <label className="flex items-center gap-3 text-[0.90625rem] text-ca-100">
                  <Toggle on={notif} onClick={() => setNotif((s) => !s)} />
                  Silenciar notificaciones
                </label>
                <p className="text-[0.8125rem] leading-[1.5] text-ca-meta">
                  El cuerpo desplaza con <code className="font-ca-mono text-[0.75rem]">.ca-scroll</code>; la cabecera y el
                  pie quedan fijos.
                </p>
              </div>
            </Modal>
          )}
        </Sample>

        <Sample
          app="ca"
          title="Popover + PopItem"
          code="Popover · PopItem"
          padded={false}
          note={
            <>
              Por defecto abre hacia arriba (<code>bottom: 100% + 10px</code>) porque su origen natural es el redactor,
              que vive al fondo. El consumidor la posiciona en el eje horizontal con <code>className</code>. Se cierra al salir el ratón, con Escape y con un clic fuera, y devuelve el foco al disparador; cada PopItem es enfocable y muestra el foco.
            </>
          }
        >
          <ThemePair>
            <div className="relative flex h-[18.75rem] w-full items-end rounded-[12px] bg-ca-header p-4">
              <div className="relative">
                <IconButton icon="paperclip" iconSize={20} title="Adjuntar" active={pop} onClick={() => setPop((v) => !v)} />
                {pop && (
                <Popover className="left-0 min-w-[14.5rem]" onClose={() => setPop(false)}>
                  <PopItem>
                    <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-ca-accent/[.18] text-ca-accent">
                      <Icon name="image" size={18} />
                    </span>
                    <span>
                      <span className="block text-[0.875rem] font-medium text-ca-50">Fotos y vídeos</span>
                      <span className="text-[0.71875rem] text-ca-meta">Galería de capturas</span>
                    </span>
                  </PopItem>
                  <PopItem>
                    <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-ca-info/[.18] text-ca-info">
                      <Icon name="file" size={18} />
                    </span>
                    <span>
                      <span className="block text-[0.875rem] font-medium text-ca-50">Documento</span>
                      <span className="text-[0.71875rem] text-ca-meta">Tus notas</span>
                    </span>
                  </PopItem>
                  <PopItem>
                    <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-ca-highlight/[.18] text-ca-highlight">
                      <Icon name="mappin" size={18} />
                    </span>
                    <span>
                      <span className="block text-[0.875rem] font-medium text-ca-50">Ubicación</span>
                      <span className="text-[0.71875rem] text-ca-meta">Compartir waypoint</span>
                    </span>
                  </PopItem>
                </Popover>
                )}
              </div>
            </div>
          </ThemePair>
        </Sample>

        <JobGap app="ca" job="avisos" />
      </Section>

      <Section
        id="ca-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="Nada de ruletas girando: la carga tiene la forma del contenido que va a llegar, y los puntos de «escribiendo» llevan el pulso de la app. ChatApp no tiene indicador de progreso."
      >
        <JobGap app="ca" job="progreso" />

        <Sample
          app="ca"
          job="vacio"
          title="Skeleton"
          code="className · style"
          padded={false}
          note="Es un shimmer sin forma propia: la forma la da la clase. Se apaga con prefers-reduced-motion."
        >
          <ThemePair>
            <div className="flex w-full max-w-[23.75rem] flex-col gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-[0.8125rem]">
                  <Skeleton className="h-[3.0625rem] w-[3.0625rem] flex-none rounded-full" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Skeleton className="h-3.5 w-1/2" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          title="Dots"
          code="sm"
          padded={false}
          note="Hereda currentColor, así que sirve tanto en la fila de contacto (acento suave) como dentro de una burbuja."
        >
          <ThemePair>
            <span className="inline-flex items-center gap-2 text-ca-accent-soft">
              <Dots />
              <span className="text-[0.875rem]">escribiendo…</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-ca-meta">
              <Dots sm />
              <span className="text-[0.8125rem]">Marta está escribiendo</span>
            </span>
          </ThemePair>
        </Sample>
      </Section>

      <Section
        id="ca-avatares"
        kicker="ChatApp"
        title="Avatar y presencia"
        lead="Una única fuente de verdad para las caras: imagen redonda con image-rendering: pixelated (son cabezas de Minecraft, no fotos) y un punto de presencia opcional abajo a la derecha."
      >
        <Sample
          app="ca"
          title="Avatar"
          code="src · size · presence"
          padded={false}
          note={
            <>
              El tamaño es un número, no una clase — el punto de presencia se posiciona contra el contenedor, así que
              escala solo. El anillo del punto usa <code>border-ca-panel</code>: si el avatar va sobre otra superficie,
              corrígelo con <code>presenceClassName</code>.
            </>
          }
        >
          <ThemePair>
            {[32, 40, 49, 56].map((s) => (
              <Avatar key={s} src={mcHead(HEAD)} size={s} alt="" />
            ))}
            <Avatar src={mcHead(HEAD)} size={49} presence="online" alt="" />
          </ThemePair>
        </Sample>

        <Sample
          app="ca"
          title="Presence"
          code="online | ingame | offline"
          padded={false}
          note="«Jugando» reutiliza el acento a propósito: es el estado que el resto de SmartRotom considera «dentro del servidor»."
        >
          <ThemePair>
            {PRESENCES.map(([status, label]) => (
              <div key={status} className="flex flex-col items-center gap-2">
                <Avatar src={mcHead(HEAD)} size={49} presence={status} alt="" />
                <span className="font-ca-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ca-meta">{label}</span>
              </div>
            ))}
            <div className="relative h-[0.8125rem] w-[0.8125rem]">
              <Presence status="online" />
            </div>
          </ThemePair>
        </Sample>
      </Section>
    </>
  )
}
