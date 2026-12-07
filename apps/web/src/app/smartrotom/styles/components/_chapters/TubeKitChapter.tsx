"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  Avatar,
  Button,
  CardSkeleton,
  ChannelRow,
  I,
  IconButton,
  LiveTag,
  Marquee,
  PlaylistRow,
  QueueItem,
  RowsSkeleton,
  SearchField,
  SectionHeader,
  StatePanel,
  TextButton,
  TextLink,
  Thumb,
  VideoCard,
  VideoRow,
} from "@/app/smartrotom/mewtube/_components/ui"
import { MONO_LABEL, Sample, Section, Swatches } from "../showcase-shared"
import {
  TUBE_BUTTON_STATES,
  TUBE_STATE_TOKENS,
  TUBE_TOKENS,
  TUBE_TYPE_ROWS,
  TUBE_VIDEO,
  TUBE_VIDEO_ROW,
  type ForcedState,
} from "./media-demo"

const KICKER = "MewTube"

function StateRow({
  label,
  states,
  variant,
  size,
  children,
}: {
  label: string
  states: ForcedState[]
  variant: "accent" | "outline" | "soft"
  size?: "md" | "lg"
  children: string
}) {
  return (
    <div className="grid w-full gap-2">
      <b className="font-mtb text-mtb-meta font-semibold text-mtb-ink-2">{label}</b>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(138px,100%),1fr))] items-end gap-x-3 gap-y-4">
        {states.map((s) => (
          <div key={s.key} className="flex min-w-0 flex-col items-start gap-2">
            <span className="font-mtb text-mtb-small text-mtb-ink-3">{s.label}</span>
            <Button variant={variant} size={size} disabled={s.disabled} className={s.force}>
              {children}
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Rule({ children }: { children: React.ReactNode }) {
  return (
    <li className="border-l-2 border-mtb-accent pl-3 font-mtb text-mtb-body text-mtb-ink-2">{children}</li>
  )
}

export function TubeKitChapter() {
  return (
    <>
      <Section
        id="mtb-tokens"
        kicker={KICKER}
        title="Tokens"
        lead={
          <>
            Literales, sin variables CSS: <code>mtb-*</code> cuelga de la raíz <code>.mtb-app</code>. El rosa marca lo activo
            y lo principal; sobre rosa, el texto va siempre en <code>mtb-accent-ink</code>.
          </>
        }
      >
        <Sample app="mtb" title="Paleta" code="colors.mtb" canvas={false} col>
          <Swatches tokens={TUBE_TOKENS} />
        </Sample>
        <Sample
          app="mtb"
          title="Estados de botón"
          code="D-28"
          canvas={false}
          col
          note="Cada estado tiene su valor calculado: no hay filtros ni opacidades arbitrarias para pintar hover o pulsado."
        >
          <Swatches tokens={TUBE_STATE_TOKENS} />
        </Sample>
        <Sample app="mtb" title="Escala tipográfica" code="font-mtb · font-mtb-display" col>
          <div className="grid w-full gap-4">
            {TUBE_TYPE_ROWS.map((r) => (
              <div key={r.meta} className="grid items-baseline gap-1 sm:grid-cols-[14rem_1fr] sm:gap-5">
                <span className={cn(MONO_LABEL, "normal-case tracking-normal text-mtb-ink-3")}>{r.meta}</span>
                <span className={cn(r.cls, "text-mtb-ink")}>{r.text}</span>
              </div>
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="mtb-botones"
        kicker={KICKER}
        title="Botones"
        lead="Cinco estados por variante: reposo, hover, foco visible, pulsado y desactivado. Solo cambia el color; sin elevación, escala ni filtro."
      >
        <Sample app="mtb" title="Principal" code="Button variant=accent" col>
          <StateRow label="Principal · 40" variant="accent" states={TUBE_BUTTON_STATES.accent}>
            Reproducir
          </StateRow>
          <StateRow label="Principal · 48" variant="accent" size="lg" states={TUBE_BUTTON_STATES.accent}>
            Reproducir
          </StateRow>
        </Sample>
        <Sample app="mtb" title="Contorno" code="Button variant=outline" col>
          <StateRow label="Contorno · 40" variant="outline" states={TUBE_BUTTON_STATES.outline}>
            Guardar
          </StateRow>
        </Sample>
        <Sample app="mtb" title="Suave" code="Button variant=soft" col>
          <StateRow label="Suave · 40" variant="soft" states={TUBE_BUTTON_STATES.soft}>
            Ver más tarde
          </StateRow>
        </Sample>
        <Sample app="mtb" title="Texto, enlace e icono" code="Button text · TextLink · IconButton">
          <Button variant="text">Mostrar más</Button>
          <TextLink href="#">Ver todo</TextLink>
          <TextButton onClick={() => {}}>Reintentar</TextButton>
          <IconButton label="Volumen">
            <I.volume size={20} />
          </IconButton>
          <IconButton label="Pantalla completa">
            <I.fullscreen size={20} />
          </IconButton>
          <IconButton label="Velocidad" wide>
            1×
          </IconButton>
        </Sample>
      </Section>

      <Section
        id="mtb-campos"
        kicker={KICKER}
        title="Campos"
        lead={
          <>
            El campo dibuja el anillo de foco en su caja con <code>focus-within</code>; el input interior quita su
            propio contorno para que se vea un solo anillo.
          </>
        }
      >
        <Sample app="mtb" title="Búsqueda" code="SearchField" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <span className="font-mtb text-mtb-small text-mtb-ink-3">Reposo</span>
              <SearchField label="Buscar vídeos" placeholder="Buscar en Boffmedia" />
            </div>
            <div className="grid gap-2">
              <span className="font-mtb text-mtb-small text-mtb-ink-3">Foco dentro</span>
              <SearchField label="Buscar con foco" placeholder="Buscar en Boffmedia" className="shadow-mtb-focus" />
            </div>
            <div className="grid gap-2">
              <span className="font-mtb text-mtb-small text-mtb-ink-3">Con texto</span>
              <SearchField label="Buscar con texto" defaultValue="reglamento de diciembre" />
            </div>
            <div className="grid gap-2">
              <span className="font-mtb text-mtb-small text-mtb-ink-3">Desactivado</span>
              <SearchField label="Buscar desactivado" placeholder="Buscar en Boffmedia" disabled />
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="mtb-identidad"
        kicker={KICKER}
        title="Avatares y etiquetas"
        lead="Cabeza cuadrada es un jugador de Boffmedia; redonda es un creador externo. El nombre accesible sale del propio avatar o, si el nombre ya está visible en el mismo enlace, queda vacío."
      >
        <Sample app="mtb" title="Jugador y externo" code="Avatar kind size" col>
          <div className="flex flex-wrap items-end gap-5">
            {([24, 40, 48, 64, 96] as const).map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Avatar kind="player" size={s} name="Torneos de Boffmedia" />
                <span className="font-mtb text-mtb-small text-mtb-ink-3">jugador · {s}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-5">
            {([24, 40, 48, 64, 96] as const).map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Avatar kind="external" size={s} name="Liga Sprite" />
                <span className="font-mtb text-mtb-small text-mtb-ink-3">externo · {s}</span>
              </div>
            ))}
          </div>
        </Sample>
        <Sample app="mtb" title="Etiquetas" code="LiveTag · duración" >
          <LiveTag label="En directo" />
          <Thumb duration="1:42:08" className="h-16 w-28 rounded-mtb-sm" />
          <span className="font-mtb text-mtb-meta text-mtb-ink-3">Sin mayúsculas, ni en etiquetas</span>
        </Sample>
        <Sample app="mtb" title="Cabecera de sección" code="SectionHeader · Marquee" col>
          <div className="grid w-full gap-3">
            <SectionHeader title="Seguir viendo" />
            <SectionHeader title="Tendencias" suffix="· España" linkLabel="Ver todo" linkHref="#" />
            <Marquee id="kit" />
          </div>
        </Sample>
      </Section>

      <Section
        id="mtb-tarjetas"
        kicker={KICKER}
        title="Tarjetas y filas"
        lead="Miniatura y título son un enlace al vídeo; el canal es otro enlace en la línea de datos, para que ningún enlace anide en otro."
      >
        <Sample app="mtb" title="Tarjeta de vídeo" code="VideoCard">
          <div className="w-full max-w-[300px]">
            <VideoCard {...TUBE_VIDEO} />
          </div>
          <div className="w-full max-w-[300px]">
            <VideoCard {...TUBE_VIDEO} showChannel={false} title="Final del torneo VGC de diciembre" duration="1:42:08" />
          </div>
        </Sample>
        <Sample app="mtb" title="Fila de resultado" code="VideoRow" col>
          <VideoRow {...TUBE_VIDEO_ROW} />
        </Sample>
        <Sample app="mtb" title="Canal y lista" code="ChannelRow · PlaylistRow · QueueItem" col>
          <div className="grid w-full gap-3">
            <ChannelRow href="#" name="Torneos de Boffmedia" meta="214 seguidores" />
            <ChannelRow href="#" name="Liga Sprite" meta="8,4 k suscriptores" />
            <PlaylistRow href="#" title="Torneos de invierno" meta="12 vídeos" />
            <QueueItem href="#" title="Final del torneo VGC de diciembre" meta="Ahora" current />
            <QueueItem href="#" title="Reglamento de diciembre explicado" meta="10:12" />
          </div>
        </Sample>
      </Section>

      <Section
        id="mtb-reproductor"
        kicker={KICKER}
        title="Reproductor"
        lead="La tira de controles, sin vídeo incrustado: botones de 40 px, la barra de progreso y el tiempo en cifras tabulares."
      >
        <Sample app="mtb" title="Controles" code="IconButton · barra" col>
          <div className="flex w-full flex-col gap-1 rounded-mtb-xl border border-mtb-line bg-mtb-bg px-4 pb-2">
            <div className="relative h-5">
              <div className="absolute inset-x-0 top-2 h-1 rounded-full bg-mtb-raised">
                <div className="h-1 w-[31%] rounded-full bg-mtb-accent" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <IconButton label="Pausa">
                <I.pause size={20} />
              </IconButton>
              <IconButton label="Volumen">
                <I.volume size={20} />
              </IconButton>
              <span className="px-2 font-mtb text-mtb-meta tabular-nums text-mtb-ink-2">32:14 / 1:42:08</span>
              <span className="ml-auto" />
              <IconButton label="Subtítulos">
                <I.captions size={20} />
              </IconButton>
              <IconButton label="Pantalla completa">
                <I.fullscreen size={20} />
              </IconButton>
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="mtb-estados"
        kicker={KICKER}
        title="Estados"
        lead="Un fallo nunca se lee como un resultado vacío: el error es un aviso con su etiqueta y el sin conexión dice que espera la red."
      >
        <Sample app="mtb" title="Cargando" code="CardSkeleton · RowsSkeleton" col>
          <div className="grid w-full gap-5 sm:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
          <RowsSkeleton label="Cargando resultados" count={2} />
        </Sample>
        <Sample app="mtb" title="Vacío" code="StatePanel kind=empty" col>
          <StatePanel
            kind="empty"
            title="Aún no has guardado nada"
            body="Lo que marques con «Ver más tarde» o «Me gusta» aparece aquí."
            actions={<Button variant="outline">Ver lo hecho en Boffmedia</Button>}
          />
        </Sample>
        <Sample app="mtb" title="Error con código" code="StatePanel kind=error" col>
          <StatePanel
            kind="error"
            label="Error al cargar"
            title="No pudimos cargar YouTube"
            body="Lo del servidor sigue disponible. Código 403 · quotaExceeded"
            actions={<Button variant="outline">Reintentar</Button>}
          />
        </Sample>
        <Sample app="mtb" title="Sin conexión y no disponible" code="kind=offline · unavailable" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <StatePanel
              kind="offline"
              label="Sin conexión"
              title="Sin conexión con el servidor"
              body="Seguimos intentándolo. Tu lista se guarda al volver."
              actions={<Button variant="outline">Reintentar</Button>}
            />
            <StatePanel kind="unavailable" title="Este vídeo no está disponible" body="El canal lo ha quitado o lo ha hecho privado." />
          </div>
        </Sample>
      </Section>

      <Section id="mtb-reglas" kicker={KICKER} title="Reglas">
        <Sample app="mtb" title="Reglas del kit" code="Tube-Kit" col>
          <ul className="m-0 grid w-full list-none gap-3 p-0">
            <Rule>El rosa marca lo activo y lo principal; sobre rosa, el texto va siempre en el tono de tinta oscura.</Rule>
            <Rule>Sin mayúsculas: ni en cabeceras ni en etiquetas.</Rule>
            <Rule>Cabeza cuadrada es un jugador de Boffmedia; redonda es un creador.</Rule>
            <Rule>Un solo anillo de foco por control, siempre visible.</Rule>
            <Rule>Un punto o un color nunca dicen un estado solos: van con una palabra.</Rule>
          </ul>
        </Sample>
      </Section>
    </>
  )
}
