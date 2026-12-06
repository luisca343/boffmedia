"use client"

import * as React from "react"
import {
  Button,
  Chip,
  Empty,
  Eyebrow,
  FilterChip,
  Icon,
  IconButton,
  Modal,
  ModalTitle,
  Pill,
  ProgressBar,
  RegionTag,
  SearchBar,
  Skeleton,
  Stat,
  StatBox,
  Switch,
  toast,
} from "../../../taxi/_components/ui"
import { JobGap, Sample, Section } from "../showcase-shared"

function SearchDemo() {
  const [q, setQ] = React.useState("")
  const [sort, setSort] = React.useState<"near" | "far">("near")
  return (
    <div className="w-full">
      <SearchBar value={q} onChange={setQ} sort={sort} onToggleSort={() => setSort(sort === "near" ? "far" : "near")} />
    </div>
  )
}

function FilterDemo() {
  const [region, setRegion] = React.useState("Todos")
  return (
    <>
      <FilterChip active={region === "Todos"} count={12} onClick={() => setRegion("Todos")}>
        Todos
      </FilterChip>
      <FilterChip active={region === "Ciudad Teras"} count={3} onClick={() => setRegion("Ciudad Teras")}>
        Ciudad Teras
      </FilterChip>
      <FilterChip active={region === "Costa"} count={2} onClick={() => setRegion("Costa")}>
        Costa
      </FilterChip>
    </>
  )
}

function ChipDemo() {
  const [on, setOn] = React.useState("Liga Teras")
  return (
    <>
      <Chip active={on === "Liga Teras"} onClick={() => setOn("Liga Teras")}>
        <Icon name="star" size={12} stroke={2.4} style={{ fill: "currentColor" }} className="text-tx-accent" />
        Liga Teras
      </Chip>
      <Chip active={on === "Puerto Wingull"} onClick={() => setOn("Puerto Wingull")}>
        <Icon name="pin" size={12} stroke={2.4} className="text-tx-blue-400" />
        Puerto Wingull
      </Chip>
    </>
  )
}

function SwitchDemo() {
  const [on, setOn] = React.useState(false)
  return (
    <div className="flex items-center gap-3">
      <Switch on={on} onChange={setOn} label="Viaje en grupo" />
      <span className="text-sm font-bold text-tx-txt">{on ? "Activado" : "Desactivado"}</span>
    </div>
  )
}

function ModalDemo() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button variant="neutral" size="sm" onClick={() => setOpen(true)}>
        Abrir
      </Button>
      {open && (
        <Modal label="Ejemplo de ventana" onClose={() => setOpen(false)}>
          <ModalTitle icon="wallet" title="Cartera" onClose={() => setOpen(false)} />
          <p className="m-0 mb-4 text-sm text-tx-txt-2">En móvil sube desde abajo; desde 700 px es un diálogo centrado.</p>
          <Button variant="soft" onClick={() => setOpen(false)} className="w-full">
            Cerrar
          </Button>
        </Modal>
      )}
    </>
  )
}

export function TxPrimitivasChapter() {
  return (
    <>
      <Section
        id="tx-botones"
        kicker="Primitivas"
        title="Botones"
        lead={
          <>
            Un solo <code>accent</code> por superficie, y siempre es el que gasta. <code>neutral</code> tiene la
            misma forma sin el cargo (recargar); <code>soft</code> es la mitad callada de una fila de dos,{" "}
            <code>ghost</code> acompaña a un icono y <code>bad</code> avisa de lo destructivo. Tres alturas
            grandes para el pulgar: 40, 48 y 56.
          </>
        }
      >
        <Sample job="variantes" title="Variantes" code="<Button variant>" app="tx" col>
          <div className="flex gap-[0.5625rem]">
            <Button variant="ghost" iconOnly aria-label="Centrar en el mapa">
              <Icon name="crosshair" size={17} stroke={2} />
            </Button>
            <Button variant="accent" className="flex-1">
              <Icon name="nav" size={17} stroke={2.4} />
              Viajar · 2.956 ¥
            </Button>
          </div>
          <div className="flex gap-[0.5625rem]">
            <Button variant="soft" className="flex-[0_0_38%]">
              Cancelar
            </Button>
            <Button variant="neutral" className="flex-1">
              <Icon name="wallet" size={17} stroke={2.2} />
              Recargar saldo
            </Button>
          </div>
          <Button variant="bad">Abandonar el viaje</Button>
        </Sample>

        <Sample job="tamanos" title="Tamaños" code="<Button size> · <IconButton>" app="tx" col>
          <div className="flex items-center gap-[0.5625rem]">
            <Button size="sm">40</Button>
            <Button size="md">48</Button>
            <Button size="lg">56</Button>
          </div>
          <div className="flex items-center gap-[0.5625rem]">
            <IconButton label="Cerrar">
              <Icon name="x" size={18} />
            </IconButton>
            <IconButton label="Centrar en ti">
              <Icon name="crosshair" size={18} stroke={2.2} />
            </IconButton>
            <IconButton label="Cartera">
              <Icon name="wallet" size={18} stroke={2.2} />
            </IconButton>
          </div>
        </Sample>

        <Sample
          job="estados"
          title="Estados"
          code="rest · disabled"
          app="tx"
          col
          note="Tab o cursor para ver foco y hover. El botón de Taxi no tiene estado pulsado."
        >
          <div className="flex flex-wrap gap-[0.5625rem]">
            <Button variant="accent">Accent</Button>
            <Button variant="neutral">Neutral</Button>
          </div>
          <div className="flex flex-wrap gap-[0.5625rem]">
            <Button variant="accent" disabled>
              Accent
            </Button>
            <Button variant="neutral" disabled>
              Neutral
            </Button>
            <Button variant="soft" disabled>
              Soft
            </Button>
            <Button variant="ghost" disabled>
              Ghost
            </Button>
            <Button variant="bad" disabled>
              Bad
            </Button>
          </div>
        </Sample>

        <Sample job="cargando" title="Cargando" code="<Button loading>" app="tx">
          <Button variant="accent" loading>
            <Icon name="nav" size={17} stroke={2.4} />
            Cobrando…
          </Button>
        </Sample>
      </Section>

      <Section
        id="tx-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead={
          <>
            <b>Chip</b> es un atajo a un destino y se pone ámbar al seleccionarse — es el mismo acto que tocar su
            chincheta. <b>FilterChip</b> es azul: filtrar es estructura, no gasto.
          </>
        }
      >
        <Sample job="campos" title="Buscar y ordenar" code="<SearchBar>" app="tx" col>
          <SearchDemo />
        </Sample>
        <Sample job="seleccion" title="Interruptor" code="<Switch on onChange label>" app="tx">
          <SwitchDemo />
        </Sample>
        <Sample title="Atajos de destino" code="<Chip active>" app="tx">
          <ChipDemo />
        </Sample>
        <Sample
          title="Filtros de región"
          code="<FilterChip count>"
          app="tx"
          note={
            <>
              Las regiones son reales: salen de los polígonos WorldGuard del mundo, resueltos por{" "}
              <code>regionForPoint</code>. El filtro sólo ofrece regiones en las que hay al menos una parada.
            </>
          }
        >
          <FilterDemo />
        </Sample>
      </Section>

      <Section id="tx-etiquetas" kicker="Primitivas" title="Etiquetas y paneles">
        <Sample job="etiquetas" title="Píldoras de barra" code="<Pill variant> · <RegionTag>" app="tx">
          <Pill as="button" variant="accent">
            <Icon name="coins" size={14} stroke={2.2} />
            9.240 ¥
            <span className="ml-px grid h-[1.0625rem] w-[1.0625rem] place-items-center rounded-full bg-tx-accent text-tx-on-accent">
              <Icon name="plus" size={11} stroke={3} />
            </span>
          </Pill>
          <Pill>
            <Icon name="nav" size={14} stroke={2.2} />
            Taxi de Teras
          </Pill>
          <RegionTag>Ciudad Teras</RegionTag>
        </Sample>
        <JobGap app="tx" job="paneles" />
        <Sample title="Rótulo" code="<Eyebrow icon count>" app="tx" col>
          <Eyebrow icon="star">Favoritos</Eyebrow>
          <Eyebrow icon="map" count="7/12">
            Sellos del pasaporte
          </Eyebrow>
        </Sample>
      </Section>

      <Section id="tx-dialogo" kicker="Primitivas" title="Diálogo y avisos">
        <Sample job="dialogo" title="Ventana" code="<Modal> · <ModalTitle>" app="tx">
          <ModalDemo />
        </Sample>
        <Sample
          job="avisos"
          title="Avisos"
          code="toast.info · success · warn · error"
          app="tx"
          note={<>Los avisos se pintan fuera de <code>.tx-app</code>, así que ToastHost los reenvuelve en una capa con tema — si no, saldrían sin colores.</>}
        >
          <Button variant="soft" onClick={() => toast.info("Añadido a favoritos")}>
            info
          </Button>
          <Button variant="soft" onClick={() => toast.success("¡Has llegado a Liga Teras!")}>
            success
          </Button>
          <Button variant="soft" onClick={() => toast.warn("Saldo bajo para este viaje")}>
            warn
          </Button>
          <Button variant="soft" onClick={() => toast.error("No se pudo cobrar el viaje")}>
            error
          </Button>
        </Sample>
      </Section>

      <Section id="tx-estados" kicker="Primitivas" title="Progreso, carga y vacío">
        <Sample job="progreso" title="Progreso" code="<ProgressBar pct>" app="tx" col>
          <ProgressBar pct={68} label="Progreso del logro" />
        </Sample>
        <Sample job="vacio" title="Vacío" code="<Empty>" app="tx" col>
          <Empty message="Ningún destino coincide con tu búsqueda." action="Ver todos" onAction={() => {}} />
        </Sample>
        <Sample title="Esqueleto" code="<Skeleton>" app="tx" col>
          <Skeleton className="h-[2.375rem] w-[7.5rem] rounded-tx-pill" />
          <Skeleton className="h-[6.5rem] rounded-tx-md" />
        </Sample>
      </Section>

      <Section
        id="tx-cifras"
        kicker="Taxi"
        title="Cifras"
        lead="Toda cifra es monoespaciada y tabular. Una tarifa que el jugador no puede pagar se pone roja, pero nunca deja de ser legible."
      >
        <Sample title="Estadística" code="<Stat variant>" app="tx" grid>
          <Stat icon="crosshair" label="Coords" value="1840, −2210" />
          <Stat icon="walking" label="Distancia" value="2.764 b" />
          <Stat icon="coins" label="Tarifa" value="1.482 ¥" variant="accent" />
          <Stat icon="coins" label="Tarifa" value="9.912 ¥" variant="bad" />
        </Sample>
        <Sample title="Caja de estadística" code="<StatBox variant>" app="tx" grid>
          <StatBox icon="map" value={7} suffix=" / 12" label="Destinos visitados" />
          <StatBox icon="coins" value="6.722" label="¥ en taxis" variant="accent" />
        </Sample>
      </Section>
    </>
  )
}
