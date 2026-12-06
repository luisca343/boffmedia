"use client"

import * as React from "react"
import { AlertCircle, AlertTriangle, Check, Icon, Info, Sparkles, X } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import {
  SmartRotomBadge,
  SmartRotomButton,
  SmartRotomPanel,
  SR_FOCUS_RING,
  SrNotice,
  SrSegmented,
  buttonVariants,
  type SrSegmentedSize,
} from "@/components/smartrotom/ui"
import { Loading, LoadingScreen } from "@/components/smartrotom/Loading"
import {
  SrSheet,
  SrSheetClose,
  SrSheetContent,
  SrSheetHeader,
  SrSheetTitle,
  SrSheetTrigger,
} from "@/components/smartrotom/chrome/SrSheet"
import { HEAD4, JobGap, MONO_LABEL, Sample, Section } from "../showcase-shared"

function GearGlyph() {
  return <Icon name="settings" size={16} />
}

const VARIANT_ROWS = [
  ["accent", "Guardar"],
  ["neutral", "Cancelar"],
  ["soft", "Duplicar"],
  ["ghost", "Descartar"],
  ["bad", "Eliminar"],
] as const

function SegmentedDemo({ size, disabled }: { size: SrSegmentedSize; disabled?: boolean }) {
  const [value, setValue] = React.useState<"a" | "b" | "c">("a")
  return (
    <SrSegmented
      label={`Demo ${size}`}
      size={size}
      disabled={disabled}
      className="w-full max-w-md"
      value={value}
      onChange={setValue}
      options={[
        { value: "a", label: "Oscuro" },
        { value: "b", label: "Claro" },
        { value: "c", label: "Auto" },
      ]}
    />
  )
}


export function SrPrimitivasChapter() {
  return (
    <>
      <Section
        id="sr-botones"
        kicker="Primitivas"
        title="Botones"
        lead={
          <>
            <code>SmartRotomButton</code> — corte diagonal y trazo de 2px. Una sola gramática: tres alturas fijas
            (32 · 40 · 48) con el corte a un cuarto de la altura, cinco variantes, un único foco y un único estado
            deshabilitado. Ningún sitio de uso sobrescribe altura, relleno ni tamaño de texto.
          </>
        }
      >
        <Sample
          job="variantes"
          title="Variantes"
          code='variant="accent | neutral | soft | ghost | bad"'
          note={
            <>
              <code>accent</code> es el CTA relleno (el valor por defecto); <code>neutral</code> el contorno
              secundario; <code>soft</code> un relleno suave sin trazo; <code>ghost</code> solo texto; <code>bad</code>{" "}
              se lee como peligro en reposo: trazo y texto rojos.
            </>
          }
        >
          {VARIANT_ROWS.map(([variant, label]) => (
            <SmartRotomButton key={variant} variant={variant}>
              {label}
            </SmartRotomButton>
          ))}
        </Sample>

        <Sample
          job="tamanos"
          title="Tamaños"
          code='size="sm | md | lg" · iconOnly'
          note={
            <>
              La altura es fija, no sale del relleno: <code>sm</code> 32px con corte de 8, <code>md</code> 40px con
              corte de 10 (por defecto) y <code>lg</code> 48px con corte de 12. <code>iconOnly</code> da un cuadrado
              a la misma altura y exige <code>aria-label</code>.
            </>
          }
        >
          <SmartRotomButton size="sm">Pequeño</SmartRotomButton>
          <SmartRotomButton>Mediano</SmartRotomButton>
          <SmartRotomButton size="lg">Grande</SmartRotomButton>
          <SmartRotomButton iconOnly size="sm" aria-label="Ajustes">
            <GearGlyph />
          </SmartRotomButton>
          <SmartRotomButton iconOnly variant="neutral" aria-label="Ajustes">
            <GearGlyph />
          </SmartRotomButton>
          <SmartRotomButton iconOnly variant="neutral" size="lg" aria-label="Ajustes">
            <GearGlyph />
          </SmartRotomButton>
        </Sample>


        <Sample
          job="estados"
          title="Estados"
          code="reposo · disabled"
          col
          note={
            <>
              <strong className="text-sr-txt">Foco:</strong> pulsa <kbd className="font-mono">Tab</kbd> sobre cualquier
              botón — el trazo pasa al color de foco (casi blanco) y engorda a 3px por los cuatro lados, diagonales
              incluidas. Deshabilitado: opacidad 50 %, sin hover ni eventos. El botón no tiene estado pulsado; eso es
              del segmentado (en Campos y selección). Tab o cursor para ver foco y hover.
            </>
          }
        >
          <div className="w-full overflow-x-auto">
            <div className="grid min-w-[22rem] grid-cols-[6rem_repeat(2,1fr)] items-center gap-x-4 gap-y-3">
              <span />
              {["Reposo", "Deshabilitado"].map((h) => (
                <span key={h} className={cn(MONO_LABEL, "text-sr-txt-dim")}>
                  {h}
                </span>
              ))}
              {VARIANT_ROWS.map(([variant, label]) => (
                <React.Fragment key={variant}>
                  <code className="font-mono text-[0.75rem] leading-none text-sr-accent">{variant}</code>
                  <span>
                    <SmartRotomButton variant={variant}>{label}</SmartRotomButton>
                  </span>
                  <span>
                    <SmartRotomButton variant={variant} disabled>
                      {label}
                    </SmartRotomButton>
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>
        </Sample>

        <Sample
          job="cargando"
          title="Cargando"
          code="loading"
          note={
            <>
              Mismo ancho y color, spinner en lugar de la etiqueta, <code>aria-busy</code>, sin clics; el spinner se
              detiene con <code>prefers-reduced-motion</code>.
            </>
          }
        >
          {VARIANT_ROWS.map(([variant, label]) => (
            <SmartRotomButton key={variant} variant={variant} loading>
              {label}
            </SmartRotomButton>
          ))}
        </Sample>

        <Sample
          title="Como enlace"
          code="asChild"
          note={
            <>
              Con <code>asChild</code> el botón cede su etiqueta al hijo (un <code>Link</code>, por ejemplo) y
              conserva el estilo y el foco.
            </>
          }
        >
          <SmartRotomButton asChild>
            <a href="#sr-botones" onClick={(e) => e.preventDefault()}>Enlace con estilo de botón</a>
          </SmartRotomButton>
        </Sample>
      </Section>

      <Section
        id="sr-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead={
          <>
            El chrome no tiene campos de texto; para elegir usa <code>SrSegmented</code>, con botones{" "}
            <code>aria-pressed</code> porque cada elección se aplica al instante. Usa las mismas tres alturas que el
            botón, el mismo foco de trazo y el mismo estado deshabilitado (que además muestra <code>cursor-wait</code>{" "}
            mientras algo está pendiente).
          </>
        }
      >
        <JobGap app="sr" job="campos" />
        <Sample job="seleccion" title="Tamaños" code='size="sm | md | lg"' col>
          <SegmentedDemo size="sm" />
          <SegmentedDemo size="md" />
          <SegmentedDemo size="lg" />
        </Sample>
        <Sample title="Deshabilitado" code="disabled" col>
          <SegmentedDemo size="md" disabled />
        </Sample>
      </Section>

      <Section
        id="sr-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead={
          <>
            <code>SmartRotomBadge</code> — la etiqueta de tono: 24px de alto, texto de 11px, sin mayúsculas. Seis
            tonos con tinta legible sobre su tinte (≥ 4,5:1); los mismos tonos que <code>SrNotice</code>. Debajo,{" "}
            <code>SmartRotomPanel</code>, la superficie del chrome: cabecera opcional (<code>title</code> +{" "}
            <code>aside</code>) y esquina cortada (<code>cut-corner</code>) salvo que pidas <code>flat</code>. La
            cabecera va en minúsculas con capitalización normal, sin mayúsculas. El relleno del cuerpo se sobrescribe
            con <code>bodyClassName</code>.
          </>
        }
      >
        <Sample job="etiquetas" title="Tonos" code='variant="accent | ok | warn | bad | info | neutral"'>
          <SmartRotomBadge>Nuevo</SmartRotomBadge>
          <SmartRotomBadge variant="ok">En línea</SmartRotomBadge>
          <SmartRotomBadge variant="warn">Pendiente</SmartRotomBadge>
          <SmartRotomBadge variant="bad">Error</SmartRotomBadge>
          <SmartRotomBadge variant="info">Beta</SmartRotomBadge>
          <SmartRotomBadge variant="neutral">Borrador</SmartRotomBadge>
        </Sample>

        <Sample
          title="Pulsable y en contexto"
          code="onClick · asChild"
          note={
            <>
              Un badge estático es un <code>div</code>. Con <code>onClick</code> (o <code>asChild</code>) se
              convierte en un <code>button</code> de verdad, con foco y estado deshabilitado. Así
              mapea <code>PresenceBadge</code>: offline → <code>neutral</code>, en juego → <code>accent</code>, en
              línea → <code>ok</code>.
            </>
          }
        >
          <SmartRotomBadge variant="info" onClick={() => undefined}>
            Filtrar
          </SmartRotomBadge>
          <SmartRotomBadge variant="info" onClick={() => undefined} disabled>
            Filtrar
          </SmartRotomBadge>
          <span className="flex items-center gap-2">
            <span className={cn(HEAD4, "text-[0.875rem] text-sr-txt")}>Notificaciones</span>
            <SmartRotomBadge>12</SmartRotomBadge>
          </span>
          <span className="flex items-center gap-2">
            <span className={cn(HEAD4, "text-[0.875rem] text-sr-txt")}>Servidor</span>
            <SmartRotomBadge variant="neutral">Wingull</SmartRotomBadge>
          </span>
        </Sample>

        <Sample job="paneles" title="Con cabecera" code="title · aside" grid>
          <SmartRotomPanel title="Ajustes" aside={<SmartRotomBadge variant="neutral">v3</SmartRotomBadge>}>
            <p className="font-body text-[0.875rem] leading-[1.6] text-sr-txt-muted">
              La esquina superior derecha va cortada a 16px (<code className="font-mono text-[0.75rem] text-sr-accent">--cut-lg</code>).
            </p>
          </SmartRotomPanel>
          <SmartRotomPanel
            title="Con acción"
            aside={
              <SmartRotomButton size="sm" variant="ghost">
                Editar
              </SmartRotomButton>
            }
          >
            <p className="font-body text-[0.875rem] leading-[1.6] text-sr-txt-muted">
              <code className="font-mono text-[0.75rem] text-sr-accent">aside</code> se alinea a la derecha de la
              cabecera: badges, botones pequeños o un contador.
            </p>
          </SmartRotomPanel>
        </Sample>

        <Sample
          title="Sin cabecera y plano"
          code="flat · bodyClassName"
          grid
          note={
            <>
              <code>flat</code> quita el corte de esquina — úsalo cuando el panel se apila con otros o vive dentro
              de una rejilla donde el corte rompería la alineación.
            </>
          }
        >
          <SmartRotomPanel>
            <span className={MONO_LABEL}>Sin título</span>
            <p className="mt-2 font-body text-[0.875rem] leading-[1.6] text-sr-txt-muted">
              Sin <code className="font-mono text-[0.75rem] text-sr-accent">title</code> no se renderiza la cabecera.
            </p>
          </SmartRotomPanel>
          <SmartRotomPanel flat title="Plano" bodyClassName="p-0">
            <div className="grid">
              {["Perfil", "Tema", "Sonido"].map((row) => (
                <span
                  key={row}
                  className="border-x-0 border-t-0 border-b border-solid border-sr-line py-[0.6875rem] px-4 font-mono text-[0.75rem] text-sr-txt-muted last:border-b-0"
                >
                  {row}
                </span>
              ))}
            </div>
          </SmartRotomPanel>
        </Sample>
      </Section>

      <Section
        id="sr-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead={
          <>
            Dos formas de interrumpir. <code>SrSheet</code> es el cajón que se abre desde un disparador; <code>SrNotice</code>{" "}
            es un mensaje en línea con barra de tono de 4px sobre <code>sr-panel</code>, icono opcional, título, causa
            y una ranura de acción. <code>bad</code> se anuncia como alerta y el resto como estado.{" "}
            <code>RotomConnectionBanner</code> se pinta con él.
          </>
        }
      >

        <Sample
          job="dialogo"
          title="Panel lateral"
          code="<SrSheet> · SrSheetTrigger · SrSheetContent"
          note={
            <>
              <code>SrSheet</code> es el cajón del chrome, montado sobre <code>ModalShell</code>: portal, Escape, cierre
              al pulsar el velo, bloqueo de scroll y foco atrapado y devuelto. Nunca se abre al cargar; el disparador
              lo abre. <code>side</code> admite <code>right</code> y <code>top</code>.
            </>
          }
        >
          <SrSheet>
            <SrSheetTrigger className={buttonVariants({ variant: "neutral" })}>Abrir panel</SrSheetTrigger>
            <SrSheetContent
              side="right"
              label="Panel de ejemplo"
              className="bg-sr-panel text-sr-txt border-l border-sr-line max-w-md"
            >
              <SrSheetClose
                aria-label="Cerrar"
                className={`absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-none text-sr-txt-muted transition-colors hover:bg-sr-panel-2 hover:text-sr-txt ${SR_FOCUS_RING}`}
              >
                <X size={16} aria-hidden="true" />
              </SrSheetClose>
              <SrSheetHeader className="pr-12">
                <SrSheetTitle className="font-display text-2xl font-bold leading-none text-sr-txt">
                  Ajustes
                </SrSheetTitle>
              </SrSheetHeader>
              <p className="font-body text-[0.875rem] leading-[1.6] text-sr-txt-muted">
                Contenido del cajón. Pulsa Escape o el velo para cerrarlo.
              </p>
            </SrSheetContent>
          </SrSheet>
        </Sample>

        <Sample job="avisos" title="Tonos" code='variant="accent | ok | warn | bad | info | neutral"' col>
          <div className="grid w-full gap-3">
            <SrNotice variant="accent" icon={<Sparkles />} title="Novedades">
              Hay una versión nueva del changelog.
            </SrNotice>
            <SrNotice variant="ok" icon={<Check />} title="Guardado">
              Tus ajustes se aplicaron.
            </SrNotice>
            <SrNotice variant="warn" icon={<AlertTriangle />} title="Reconectando">
              Se perdió la conexión; reintentando.
            </SrNotice>
            <SrNotice
              variant="bad"
              icon={<AlertCircle />}
              title="No se pudo conectar"
              action={
                <SmartRotomButton variant="neutral" size="sm">
                  Reintentar
                </SmartRotomButton>
              }
            >
              El servidor no responde.
            </SrNotice>
            <SrNotice variant="info" icon={<Info />} title="Consejo">
              Pulsa Tab para ver el foco.
            </SrNotice>
            <SrNotice variant="neutral">Sin tono: solo texto sobre el panel.</SrNotice>
          </div>
        </Sample>
      </Section>

      <Section
        id="sr-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead={
          <>
            El chrome no tiene barras de progreso. Para esperar hay un único spinner: un anillo de 2px con el borde superior transparente girando. <code>Loading</code>{" "}
            acepta <code>width</code>, <code>height</code> y un <code>colorClass</code> (una clase de{" "}
            <em>borde</em> completa, nunca construida al vuelo) — por defecto{" "}
            <code>border-sr-accent</code>.
          </>
        }
      >
        <JobGap app="sr" job="progreso" />
        <Sample
          job="vacio"
          title="Spinner"
          code="<Loading width height colorClass>"
          note={
            <>
              <code>colorClass</code> reemplaza el color del anillo entero, así que pásale siempre una clase{" "}
              <code>border-*</code> literal: <code>border-sr-ok</code>, <code>border-sr-bad</code>…
            </>
          }
        >
          {[
            ["24px", 24, "border-sr-accent"],
            ["40px", 40, "border-sr-accent"],
            ["40px · ok", 40, "border-sr-ok"],
            ["40px · bad", 40, "border-sr-bad"],
            ["64px", 64, "border-sr-txt-dim"],
          ].map(([label, size, tone]) => (
            <div key={label as string} className="grid justify-items-center gap-2">
              <Loading width={size as number} height={size as number} colorClass={tone as string} />
              <code className="font-mono text-[0.6875rem] leading-none text-sr-txt-dim">{label as string}</code>
            </div>
          ))}
        </Sample>

        <Sample
          title="Pantalla de carga"
          code="<LoadingScreen>"
          padded={false}
          note={
            <>
              <code>LoadingScreen</code> ocupa el 100 % de su contenedor y pinta el fondo{" "}
              <code>bg-sr-bg</code>: móntalo dentro de la caja que está esperando, no en la página entera.
            </>
          }
        >
          <div className="h-[13.75rem] w-full border border-solid border-sr-line">
            <LoadingScreen />
          </div>
        </Sample>
      </Section>
    </>
  )
}
