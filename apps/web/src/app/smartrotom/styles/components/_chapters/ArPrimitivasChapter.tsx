"use client"

import * as React from "react"
import {
  Button,
  Corners,
  Icon,
  Input,
  Modal,
  Panel,
  ProgressBar,
  Ring,
  SectionTitle,
  Segmented,
  Skeleton,
  StatCard,
  Switch,
  Tag,
} from "@/app/smartrotom/arcade/_components/ui"
import { JobGap, Sample, Section } from "../showcase-shared"
import { chapterHref } from "../showcase-data"

function ModalDemo({ variant, label }: { variant: "cyan" | "magenta" | "bad"; label: string }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button variant="neutral" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Diálogo de ejemplo"
        kicker="Aviso"
        variant={variant}
        size="sm"
        footer={
          <Button variant="neutral" size="sm" onClick={() => setOpen(false)}>
            Cerrar
          </Button>
        }
      >
        El marco y el halo cambian con la variante; el cierre, el foco y el fondo los pone la base compartida.
      </Modal>
    </>
  )
}

function Controls() {
  const [on, setOn] = React.useState(true)
  const [scan, setScan] = React.useState<"off" | "subtle" | "strong">("subtle")
  return (
    <>
      <Switch on={on} onToggle={() => setOn(!on)} label="Efectos de sonido" />
      <Segmented
        label="Intensidad de scanlines"
        value={scan}
        onChange={setScan}
        options={[
          { value: "off", label: "Off" },
          { value: "subtle", label: "Sutil" },
          { value: "strong", label: "Intenso" },
        ]}
      />
    </>
  )
}

function WrapControls() {
  const [r, setR] = React.useState("todas")
  return (
    <Segmented
      label="Filtro de rareza"
      value={r}
      onChange={setR}
      options={[
        { value: "todas", label: "Todas" },
        { value: "comun", label: "Común", activeClassName: "border-white/30 bg-white/[.12] text-ar-ink" },
        { value: "rara", label: "Rara", activeClassName: "border-ar-cyan/50 bg-ar-cyan/[.18] text-ar-cyan" },
        { value: "epica", label: "Épica", activeClassName: "border-ar-violet/50 bg-ar-violet/[.18] text-ar-violet-2" },
        { value: "legendaria", label: "Legendaria", activeClassName: "border-ar-amber/50 bg-ar-amber/[.18] text-ar-amber" },
        { value: "mitica", label: "Mítica", activeClassName: "border-ar-magenta/50 bg-ar-magenta/[.18] text-ar-magenta-2" },
      ]}
    />
  )
}

function DisabledControls() {
  const [scan, setScan] = React.useState<"off" | "on">("on")
  return (
    <>
      <Switch on label="Efectos de sonido (bloqueado)" onToggle={() => {}} disabled />
      <Segmented
        label="Intensidad (bloqueado)"
        value={scan}
        onChange={setScan}
        disabled
        options={[
          { value: "off", label: "Off" },
          { value: "on", label: "On" },
        ]}
      />
      <div className="w-[13.75rem]">
        <Input placeholder="Campo bloqueado" aria-label="Campo bloqueado de ejemplo" disabled />
      </div>
    </>
  )
}

export function ArPrimitivasChapter() {
  return (
    <>
      <Section
        id="ar-botones"
        kicker="Primitivas"
        title="Botones"
        lead="Cada botón relleno es un pulsador de plástico iluminado: degradado de arriba abajo, bisel blanco en el canto superior, bisel oscuro en el inferior y un halo de color debajo. Todos tienen el tacto de pulsador: suben un píxel al pasar por encima y bajan uno al pulsar. El acento es el magenta; el cian es el color del sistema y del foco."
      >
        <Sample job="variantes" title="Variantes" code="<Button variant size icon />" app="ar">
          <Button variant="accent" icon={<Icon.Joystick s={14} />}>
            Jugar
          </Button>
          <Button variant="neutral" icon={<Icon.Reset s={14} />}>
            Reiniciar
          </Button>
          <Button variant="soft" icon={<Icon.Sparkle s={14} />}>
            Destacar
          </Button>
          <Button variant="ghost" icon={<Icon.Trophy s={14} />}>
            Recompensas
          </Button>
          <Button variant="bad" icon={<Icon.X s={14} />}>
            Abandonar
          </Button>
          <Button variant="cyan" icon={<Icon.Sparkle s={14} />}>
            Reclamar
          </Button>
          <Button variant="amber" icon={<Icon.Coin s={14} />}>
            Abrir caja
          </Button>
        </Sample>

        <Sample
          job="tamanos"
          title="Tamaños"
          code="size=sm|md|lg · iconOnly"
          app="ar"
          note="Alturas fijas de 32, 40 y 48 píxeles. La variante neutral es la única sin versalita ni espaciado: es el botón que no quiere que lo mires."
        >
          <Button variant="accent" size="sm">
            Pequeño
          </Button>
          <Button variant="accent" size="md">
            Medio
          </Button>
          <Button variant="accent" size="lg">
            Grande
          </Button>
          <Button variant="neutral" size="sm" iconOnly aria-label="Reiniciar">
            <Icon.Reset s={14} />
          </Button>
          <Button variant="neutral" size="md" iconOnly aria-label="Reiniciar">
            <Icon.Reset s={14} />
          </Button>
          <Button variant="neutral" size="lg" iconOnly aria-label="Reiniciar">
            <Icon.Reset s={16} />
          </Button>
        </Sample>

        <Sample
          job="estados"
          title="Estados"
          code="rest · disabled"
          app="ar"
          note="Tab o cursor para ver foco y hover. El botón del arcade no tiene estado pulsado."
        >
          <Button variant="accent">Jugar</Button>
          <Button variant="neutral">Jugar</Button>
          <Button variant="cyan">Jugar</Button>
          <Button variant="accent" disabled>
            Sin cajas
          </Button>
          <Button variant="neutral" disabled>
            Sin cajas
          </Button>
          <Button variant="soft" disabled>
            Sin cajas
          </Button>
          <Button variant="ghost" disabled>
            Sin cajas
          </Button>
          <Button variant="bad" disabled>
            Sin cajas
          </Button>
          <Button variant="cyan" disabled>
            Sin cajas
          </Button>
          <Button variant="amber" disabled>
            Sin cajas
          </Button>
        </Sample>

        <Sample
          job="cargando"
          title="Cargando"
          code="loading"
          app="ar"
          note="La etiqueta conserva su hueco, así que el botón no cambia de ancho al empezar la acción."
        >
          <Button variant="accent" loading>
            Reclamar
          </Button>
          <Button variant="neutral" loading>
            Reclamar
          </Button>
          <Button variant="soft" loading>
            Reclamar
          </Button>
          <Button variant="ghost" loading>
            Reclamar
          </Button>
          <Button variant="bad" loading>
            Reclamar
          </Button>
          <Button variant="cyan" loading>
            Reclamar
          </Button>
          <Button variant="amber" loading>
            Reclamar
          </Button>
        </Sample>

        <Sample
          title="Como enlace"
          code="href · disabled"
          app="ar"
          note="Con href el botón es un enlace de next/link con la misma piel: una sola parada de tabulador. Desactivado se convierte en un span con aria-disabled, fuera del orden de tabulación."
        >
          <Button variant="accent" href={chapterHref("Arcade/Primitivas", "ar-j-variantes")}>
            Ir a la colección
          </Button>
          <Button variant="neutral" size="sm" href={chapterHref("Arcade/Primitivas", "ar-j-variantes")}>
            Volver
          </Button>
          <Button variant="cyan" href={chapterHref("Arcade/Primitivas", "ar-j-variantes")} disabled>
            Sin acceso
          </Button>
        </Sample>
      </Section>

      <Section
        id="ar-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Campo, interruptor y segmentado. Los tres viven en Ajustes y en los juegos, y tienen el mismo tacto de pulsador."
      >
        <Sample
          job="campos"
          title="Campo"
          code="<Input size=sm|md|lg />"
          app="ar"
          note="Tres alturas: 32, 40 y 48 píxeles."
        >
          <div className="w-[13.75rem]">
            <Input size="sm" placeholder="Pequeño (32)" aria-label="Campo pequeño" />
          </div>
          <div className="w-[13.75rem]">
            <Input size="md" placeholder="Medio (40)" aria-label="Campo medio" />
          </div>
          <div className="w-[13.75rem]">
            <Input size="lg" placeholder="Grande (48)" aria-label="Campo grande" />
          </div>
        </Sample>

        <Sample job="seleccion" title="Interruptor y segmentado" code="<Switch /> <Segmented />" app="ar">
          <Controls />
        </Sample>

        <Sample
          title="Segmentado: fila larga y tono por opción"
          code="activeClassName · flex-wrap"
          app="ar"
          note="Si las opciones no caben, la fila salta de línea en vez de desbordar. Cada opción puede llevar su propio color activo, para que las pieles de rareza sigan siendo color de datos."
        >
          <div className="w-[17.5rem] max-w-full">
            <WrapControls />
          </div>
        </Sample>

        <Sample title="Desactivados" code="disabled" app="ar">
          <DisabledControls />
        </Sample>
      </Section>

      <Section
        id="ar-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="Las etiquetas son mono, versalita, muy espaciadas, en un marco de neón translúcido: el color dice qué es (cian sistema, magenta en vivo, violeta raro, ámbar premio, lima confirmado). El panel es la unidad de superficie: un cristal oscuro en un marco de neón, con las scanlines ya encima."
      >
        <Sample job="etiquetas" title="Variantes" code="<Tag variant size />" app="ar">
          <Tag variant="cyan">Nuevo</Tag>
          <Tag variant="magenta">Hot</Tag>
          <Tag variant="violet">Épico</Tag>
          <Tag variant="amber">Legendario</Tag>
          <Tag variant="lime">Reclamado</Tag>
          <Tag variant="neutral">Bloqueado</Tag>
        </Sample>

        <Sample title="Tamaños y con icono" code="size=sm|md|lg" app="ar" note="Ninguna etiqueta baja de 11 píxeles.">
          <Tag variant="cyan" size="sm">
            sm
          </Tag>
          <Tag variant="cyan" size="md">
            md
          </Tag>
          <Tag variant="cyan" size="lg">
            lg
          </Tag>
          <Tag variant="violet" size="md">
            <Icon.Box s={13} /> 3 cajas
          </Tag>
          <Tag variant="lime" size="md">
            <Icon.Shield s={13} /> Día 4 reclamado
          </Tag>
        </Sample>

        <Sample job="paneles" title="Tonos" code="<Panel tone tight glow />" app="ar" grid>
          <Panel tone="void">
            <div className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-cyan">void</div>
            <p className="mt-2 font-ar text-xs text-ar-ink-dim">El panel por defecto.</p>
          </Panel>
          <Panel tone="deep">
            <div className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-violet-2">deep</div>
            <p className="mt-2 font-ar text-xs text-ar-ink-dim">Para lo que va dentro de otro panel.</p>
          </Panel>
          <Panel tone="cyan">
            <div className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-cyan">cyan</div>
            <p className="mt-2 font-ar text-xs text-ar-ink-dim">Héroe, marcador, sistema.</p>
          </Panel>
          <Panel tone="magenta">
            <div className="font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-magenta-2">magenta</div>
            <p className="mt-2 font-ar text-xs text-ar-ink-dim">Inventario, botín, lo que está vivo.</p>
          </Panel>
        </Sample>

        <Sample
          title="Escuadras y cabecera"
          code="<Corners /> · <SectionTitle />"
          app="ar"
          col
          note="Las esquinas van en un padre con posición relativa (todo panel lo es) y son decorativas: nunca entran en el árbol de accesibilidad."
        >
          <Panel tone="void" className="relative w-full">
            <Corners tone="cyan" inset={10} size={14} />
            <SectionTitle
              kicker="Librería · 6 juegos"
              title="Juegos Arcade"
              accent="cyan"
              right={<Tag variant="cyan">Todos</Tag>}
            />
            <p className="font-ar text-xs text-ar-ink-dim">
              El título de sección: rótulo píxel arriba, titular píxel debajo, controles a la derecha.
            </p>
          </Panel>
        </Sample>
      </Section>

      <Section
        id="ar-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="El único diálogo del arcade: portal, Escape, cierre al pulsar fuera, foco atrapado y devuelto al botón que lo abrió. Solo cambia el marco."
      >
        <Sample job="dialogo" title="Variantes" code="<Modal variant=cyan|magenta|bad />" app="ar">
          <ModalDemo variant="cyan" label="Abrir cian" />
          <ModalDemo variant="magenta" label="Abrir magenta" />
          <ModalDemo variant="bad" label="Abrir destructivo" />
        </Sample>

        <JobGap app="ar" job="avisos" />
      </Section>

      <Section
        id="ar-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="Barra, esqueleto, anillo y tarjeta de dato. Toda cifra va en mono tabular: en un marcador, los números no deben bailar al cambiar."
      >
        <Sample job="progreso" title="Barra" code="<ProgressBar value max tone height />" app="ar" col>
          <div className="grid w-full gap-3">
            <ProgressBar value={4} max={7} tone="cyan" label="Racha" />
            <ProgressBar value={70} max={100} tone="amber" label="Común" />
            <ProgressBar value={30} max={100} tone="violet" label="Épico" />
            <ProgressBar value={5} max={100} tone="magenta" label="Legendario" />
          </div>
        </Sample>

        <Sample job="vacio" title="Skeleton" code="<Skeleton className />" app="ar" col>
          <div className="grid w-full grid-cols-7 gap-2.5">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-[6.5rem]" />
            ))}
          </div>
        </Sample>

        <Sample
          title="Anillo y tarjetas"
          code="<Ring /> · <StatCard />"
          app="ar"
          note="El anillo del HUD marca el día de la racha, no un nivel: el arcade no tiene XP ni niveles (ver «Diferido»)."
        >
          <Ring label={4} value={4} max={7} title="Día de la racha" />
          <Ring label={7} value={7} max={7} tone="amber" title="Semana completa" />
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <StatCard
              kicker="Racha total"
              value={21}
              sub="días reclamados seguidos"
              tone="cyan"
              icon={<Icon.Trophy s={18} />}
            />
            <StatCard
              kicker="Cajas sin abrir"
              value={3}
              sub="en tu inventario"
              tone="violet"
              icon={<Icon.Box s={18} />}
            />
          </div>
        </Sample>
      </Section>
    </>
  )
}
