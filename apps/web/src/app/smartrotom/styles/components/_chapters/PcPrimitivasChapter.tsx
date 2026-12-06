"use client"

import * as React from "react"
import {
  Bar,
  Button,
  Chip,
  ChipButton,
  Icon,
  Input,
  Kbd,
  Modal,
  Panel,
  Select,
  Skeleton,
  Switch,
  ToastHost,
  hpTone,
  statTone,
  toast,
} from "@/app/smartrotom/pc/_components/ui"
import { Sample, Section } from "../showcase-shared"

export function PcPrimitivasChapter() {
  const [on, setOn] = React.useState(true)
  const [modalOpen, setModalOpen] = React.useState(false)
  const [view, setView] = React.useState("todos")

  return (
    <>
      <Section
        id="pc-botones"
        kicker="Primitivas"
        title="Botones"
        lead="Cinco variantes en tres alturas, con estado encendido y de carga. Todo es cristal salvo el acento."
      >
        <Sample
          title="Variantes"
          code='<Button variant="accent" | "neutral" | "soft" | "ghost" | "bad" />'
          app="pc"
          job="variantes"
          note="El acento es el único degradado de la app y se reserva para la acción que cierra un flujo (Aplicar, Reintentar); todo lo demás es cristal. El destructivo se lee como tal sin pasar el cursor: trazo y texto en rosa."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent"><Icon name="check" size={15} /> Aplicar</Button>
            <Button variant="neutral"><Icon name="boxes" size={15} /> Mover a…</Button>
            <Button variant="soft"><Icon name="sparkles" size={15} /> Sugerir</Button>
            <Button variant="ghost"><Icon name="x" size={15} /> Deseleccionar</Button>
            <Button variant="bad"><Icon name="trash" size={15} /> Destructivo</Button>
          </div>
        </Sample>

        <Sample
          title="Tamaños"
          code='<Button size="sm" | "md" | "lg" />'
          app="pc"
          job="tamanos"
          note="Tres alturas fijas: 32, 40 y 48. El Input y el Select miden lo mismo en cada paso, así que se alinean en una misma fila sin ajustes."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent" size="sm">Pequeño</Button>
            <Button variant="accent" size="md">Mediano</Button>
            <Button variant="accent" size="lg">Grande</Button>
            <Button variant="neutral" size="sm" iconOnly aria-label="Filtros">
              <Icon name="sliders" size={15} />
            </Button>
            <Button variant="neutral" size="md" iconOnly aria-label="Filtros">
              <Icon name="sliders" size={17} />
            </Button>
            <Button variant="neutral" size="lg" iconOnly aria-label="Filtros">
              <Icon name="sliders" size={19} />
            </Button>
          </div>
          <div className="mt-4 flex max-w-lg flex-wrap items-center gap-2.5">
            <Input size="md" placeholder="Buscar…" className="min-w-0 flex-1" aria-label="Buscar" />
            <Select size="md" defaultValue="box" aria-label="Ordenar por" className="w-36">
              <option value="box">Caja</option>
              <option value="level">Nivel</option>
            </Select>
            <Button variant="accent" size="md">Buscar</Button>
          </div>
        </Sample>

        <Sample
          title="Estados"
          code='<Button active /> · <Button disabled />'
          app="pc"
          job="estados"
          note={
            <>
              Tab o cursor para ver foco y hover. El estado <code>active</code> es el que usa la barra superior para los
              modos que se quedan encendidos —doble caja, selección múltiple—; para otro tono,
              <code> activeClass</code> sustituye la piel entera. Desactivado no recibe foco ni cursor.
            </>
          }
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="neutral" iconOnly aria-label="Filtros">
              <Icon name="sliders" size={17} />
            </Button>
            <Button variant="neutral" iconOnly active aria-label="Doble caja">
              <Icon name="columns" size={17} />
            </Button>
            <Button
              variant="neutral"
              iconOnly
              active
              activeClass="border-pc-cyan bg-pc-cyan/[.16] text-pc-cyan"
              aria-label="Selección múltiple"
            >
              <Icon name="check" size={17} />
            </Button>
            <Button variant="neutral" iconOnly disabled aria-label="Siguiente">
              <Icon name="chevR" size={16} />
            </Button>
            <Button variant="accent" disabled><Icon name="check" size={15} /> Aplicar</Button>
            <Button variant="bad" disabled><Icon name="trash" size={15} /> Destructivo</Button>
          </div>
        </Sample>

        <Sample
          title="Cargando"
          code='<Button loading />'
          app="pc"
          job="cargando"
          note="Cargando conserva el ancho del botón."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent" loading><Icon name="check" size={15} /> Aplicar</Button>
            <Button variant="neutral" loading><Icon name="boxes" size={15} /> Mover a…</Button>
            <Button variant="soft" loading><Icon name="sparkles" size={15} /> Sugerir</Button>
            <Button variant="ghost" loading><Icon name="x" size={15} /> Deseleccionar</Button>
            <Button variant="bad" loading><Icon name="trash" size={15} /> Destructivo</Button>
          </div>
        </Sample>
      </Section>

      <Section
        id="pc-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Un único pozo hundido para escribir; el interruptor y el chip-botón eligen."
      >
        <Sample
          title="Campos"
          code='<Input size="md" /> · <Select size="md" />'
          app="pc"
          job="campos"
          note="Un único pozo hundido, compartido por input, select y textarea, para que un rango de nivel y un código de compartir parezcan el mismo control."
        >
          <div className="flex max-w-md flex-col gap-3">
            <div className="relative">
              <Icon
                name="search"
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pc-fg-subtle"
              />
              <Input placeholder="Buscar por nombre o número…" aria-label="Buscar" className="pl-9" />
            </div>
            <Select defaultValue="box" aria-label="Ordenar por">
              <option value="box">Caja</option>
              <option value="level">Nivel</option>
              <option value="iv">IV total</option>
            </Select>
          </div>
        </Sample>

        <Sample
          title="Selección"
          code='<Switch /> · <ChipButton active disabled />'
          app="pc"
          job="seleccion"
        >
          <div className="flex max-w-md flex-col gap-3">
            <div className="flex items-center gap-3">
              <Switch checked={on} onChange={setOn} label="Sonido" />
              <span className="text-[0.8125rem] text-pc-fg-muted">Sonido</span>
              <Switch checked={false} onChange={() => {}} label="Desactivado" disabled />
              <span className="text-[0.8125rem] text-pc-fg-subtle">Desactivado</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["todos", "sparkles", "Todos los Shiny"],
                  ["fav", "heart", "Favoritos"],
                ] as const
              ).map(([id, icon, label]) => (
                <ChipButton key={id} active={view === id} onClick={() => setView(id)}>
                  <Icon name={icon} size={12} className={id === "todos" ? "text-pc-gold" : "text-pc-rose"} /> {label}
                </ChipButton>
              ))}
              <ChipButton className="border-dashed">
                <Icon name="bookmark" size={12} /> Guardar vista
              </ChipButton>
              <ChipButton disabled>
                <Icon name="tag" size={12} /> Desactivado
              </ChipButton>
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="pc-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="Chips para lo que se lee y paneles de cristal para agrupar; la tecla se dibuja aparte."
      >
        <Sample title="Etiquetas" code="<Chip />" app="pc" job="etiquetas" note="El chip se lee; si hay que pulsarlo, es un ChipButton (en Selección).">
          <div className="flex flex-wrap items-center gap-2">
            <Chip>Nv 100</Chip>
            <Chip className="border-pc-violet text-pc-violet">
              <Icon name="zap" size={11} /> Legend.
            </Chip>
            <Chip className="font-pc-mono">⌘K</Chip>
          </div>
        </Sample>

        <Sample title="Kbd" code="<Kbd />" app="pc">
          <span className="flex items-center gap-1.5 text-[0.75rem] text-pc-fg-subtle">
            Pulsa <Kbd>/</Kbd> para buscar
          </span>
        </Sample>

        <Sample
          title="Paneles"
          code="<Panel />"
          app="pc"
          job="paneles"
          note="Cristal sobre la pizarra: agrupa sin levantar."
        >
          <Panel className="w-full max-w-sm p-4">
            <div className="font-pc-display text-[0.9375rem] font-bold">Caja 3</div>
            <p className="mt-1 text-[0.8125rem] text-pc-fg-muted">24 de 30 huecos ocupados.</p>
          </Panel>
        </Sample>
      </Section>

      <Section
        id="pc-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="La ventana de cristal sobre un velo desenfocado y la píldora que avisa y se va sola."
      >
        <Sample
          title="Diálogo"
          code="<Modal title subtitle icon footer onClose />"
          app="pc"
          job="dialogo"
          note="Se abre sólo desde un disparador. Escape, el fondo y la X la cierran; el foco vuelve al botón que la abrió."
        >
          <Button variant="neutral" onClick={() => setModalOpen(true)}>
            <Icon name="boxes" size={15} /> Abrir diálogo
          </Button>
          {modalOpen && (
            <Modal
              onClose={() => setModalOpen(false)}
              title="Mover a otra caja"
              subtitle="Caja 3 → Caja 4"
              icon="boxes"
              width={420}
              footer={
                <>
                  <Button variant="ghost" onClick={() => setModalOpen(false)}>
                    Cancelar
                  </Button>
                  <Button variant="accent" className="ml-auto" onClick={() => setModalOpen(false)}>
                    Mover
                  </Button>
                </>
              }
            >
              <p className="p-4 text-[0.8125rem] text-pc-fg-muted">Los seis Pokémon seleccionados pasan a la caja 4.</p>
            </Modal>
          )}
        </Sample>

        <Sample
          title="Avisos"
          code="toast(msg, kind) · <ToastHost />"
          app="pc"
          job="avisos"
          note="Una píldora de cristal con un punto de color: verde para lo que sale bien, rosa para los fallos."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="neutral" onClick={() => toast.success("Caja actualizada.")}>
              Aviso correcto
            </Button>
            <Button variant="soft" onClick={() => toast("No se pudo mover.", "error")}>
              Aviso de fallo
            </Button>
          </div>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="pc-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="Una sola barra para todo: lo lleno que está una caja, los PS, una estadística. Lo que cambia es el tono, y el tono siempre es un dato."
      >
        <Sample
          title="Bar · statTone · hpTone"
          code="<Bar pct={n} tone={statTone(v)} />"
          app="pc"
          job="progreso"
          note="El tono se pasa como valor en línea, no como clase: sale de un número (una estadística, unos PS, cuántos Pokémon caben en la caja), y una clase interpolada no compilaría."
        >
          <div className="flex max-w-md flex-col gap-3">
            {[
              ["Atq", 134],
              ["Def", 95],
              ["Vel", 72],
              ["AtE", 48],
            ].map(([label, v]) => (
              <div key={label as string} className="flex items-center gap-2.5">
                <span className="w-9 font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{label}</span>
                <span className="w-9 text-right font-pc-mono text-[0.78125rem] font-bold">{v}</span>
                <Bar pct={((v as number) / 200) * 100} tone={statTone(v as number)} className="flex-1" />
              </div>
            ))}
            <div className="mt-1 flex items-center gap-2.5">
              <span className="w-[4.5rem] text-[0.75rem] text-pc-fg-muted">PS</span>
              <Bar pct={38} tone={hpTone(0.38)} height={5} className="flex-1" />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-[4.5rem] text-[0.75rem] text-pc-fg-muted">Pokédex</span>
              <Bar
                pct={62}
                tone="linear-gradient(90deg, rgb(var(--pc-accent)), rgb(var(--pc-cyan)))"
                height={7}
                className="flex-1"
              />
            </div>
          </div>
        </Sample>

        <Sample title="Vacío y carga" code="<Panel /> · <Skeleton />" app="pc" job="vacio" note="Cristal, y dentro el brillo que barre.">
          <Panel className="w-full max-w-sm p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-12 w-12 rounded-pc-sm" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-6 gap-1.5">
              {Array.from({ length: 12 }, (_, i) => (
                <Skeleton key={i} className="aspect-square" />
              ))}
            </div>
          </Panel>
        </Sample>
      </Section>
    </>
  )
}
