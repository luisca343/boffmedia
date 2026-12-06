"use client"

import * as React from "react"
import {
  Button,
  Checkbox,
  Chip,
  CornerBadge,
  Countdown,
  DividerLabel,
  EmptyState,
  Icon,
  Input,
  IVMeter,
  Modal,
  ModalHead,
  Panel,
  Price,
  PriceChart,
  PriceInput,
  RarityBadge,
  Range,
  Seg,
  Select,
  Skeleton,
  Stars,
  StatBar,
  NavBadge,
  Stepper,
  Tabs,
  Table,
  TD,
  Textarea,
  TH,
  Toggle,
  ToastHost,
  toast,
  TR,
  TrustBadges,
  TypeBadge,
  ValueBox,
} from "@/app/smartrotom/wigglypop/_components/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { JobGap, Sample, Section } from "../showcase-shared"

// Static sample copy — the app itself resolves these via next-intl.
const ESCROW_STEPS = ["Pago retenido", "Transferencia PC", "Pago liberado"]

/** Wigglypop's primitive library — `wp-*`. Every specimen renders from real props. */
export function WpPrimitivasChapter() {
  const { number } = useFormat()
  const [toggle, setToggle] = React.useState(true)
  const [check, setCheck] = React.useState(true)
  const [tab, setTab] = React.useState("fixed")
  const [seg, setSeg] = React.useState("cozy")
  const [range, setRange] = React.useState(24000)
  const [modal, setModal] = React.useState(false)
  const [row, setRow] = React.useState<string | null>(null)

  // An hour and a half out, so the countdown is on the calm side of its urgency
  // switch — under an hour it turns rose and starts counting seconds.
  const endsAt = React.useMemo(() => new Date(Date.now() + 90 * 60_000).toISOString(), [])

  return (
    <>
      <Section
        id="wp-botones"
        kicker="Primitivas"
        title="Botones"
        lead={<>Cinco variantes, y el reparto importa: <code>accent</code> es el degradado rosa con tinta oscura y va UNA sola vez por vista, sobre la acción que justifica esa vista. Dos en una pantalla y no se lee ninguna. <code>soft</code> es la segunda mejor acción junto a ella; <code>bad</code> sólo revela el rosa al pasar por encima — destructivo, nunca alarmista de antemano. Tres tamaños, 32 / 40 / 48, los mismos que Input, Select y PriceInput.</>}
      >
        <Sample job="variantes" title="Variantes" code="<Button variant>" app="wp">
          <Button variant="neutral">Neutro</Button>
          <Button variant="accent">
            <Icon name="cart" size={16} />
            Comprar ahora
          </Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="bad">
            <Icon name="trash" size={15} />
            Eliminar
          </Button>
          <Button variant="soft">Guardar para luego</Button>
          <Button variant="neutral" iconOnly aria-label="Buscar">
            <Icon name="search" size={16} />
          </Button>
        </Sample>

        <Sample job="tamanos" title="Tamaños" code="<Button size>" app="wp">
          <Button variant="neutral" size="sm">Pequeño · 32</Button>
          <Button variant="neutral" size="md">Mediano · 40</Button>
          <Button variant="neutral" size="lg">Grande · 48</Button>
          <Button variant="accent" size="sm" iconOnly aria-label="Buscar">
            <Icon name="search" size={14} />
          </Button>
          <Button variant="accent" size="md" iconOnly aria-label="Buscar">
            <Icon name="search" size={16} />
          </Button>
          <Button variant="accent" size="lg" iconOnly aria-label="Buscar">
            <Icon name="search" size={18} />
          </Button>
        </Sample>

        <Sample
          job="estados"
          title="Estados"
          code="<Button /> · <Button disabled>"
          app="wp"
          note={<>Tab o cursor para ver foco y hover. Deshabilitado baja a la mitad de opacidad y no reacciona al pasar por encima. El botón no tiene estado pulsado: lo que alterna es <code>Toggle</code>.</>}
        >
          <Button variant="accent">Comprar ahora</Button>
          <Button variant="accent" disabled>
            Comprar ahora
          </Button>
          <Button variant="neutral">Neutro</Button>
          <Button variant="neutral" disabled>
            Deshabilitado
          </Button>
          <Button variant="ghost" disabled>
            Fantasma
          </Button>
        </Sample>

        <Sample
          job="cargando"
          title="Cargando"
          code="<Button loading>"
          app="wp"
          note={<>Con <code>loading</code> el botón conserva su ancho y su nombre, muestra un indicador y deja de aceptar clics.</>}
        >
          <Button variant="accent" loading>
            Pagar
          </Button>
          <Button variant="neutral" loading>
            Guardando
          </Button>
        </Sample>
      </Section>

      <Section
        id="wp-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead={<>Todos los controles comparten el mismo cromo y las mismas alturas que el botón (32 / 40 / 48, con <code>size</code>). El foco por teclado es el contorno de la app, rosa fuerte de 3px, el mismo en todo el mercado; el borde del campo además se vuelve rosa. Deshabilitado, un control baja a la mitad de opacidad y no reacciona. Para elegir hay cuatro piezas: pestañas, segmentado, interruptor y casilla.</>}
      >
        <Sample job="campos" title="Campos" code="<Input> <Select> <Textarea> <PriceInput>" app="wp" col>
          <Input placeholder="Buscar…" aria-label="Buscar" />
          <Input size="sm" placeholder="Pequeño · 32" aria-label="Pequeño" />
          <Input size="lg" placeholder="Grande · 48" aria-label="Grande" />
          <Input disabled placeholder="Deshabilitado" aria-label="Deshabilitado" />
          <PriceInput defaultValue={9450} aria-label="Precio" />
          <Select defaultValue="relevance" aria-label="Ordenar">
            <option value="relevance">Relevancia</option>
            <option value="price-asc">Precio: menor</option>
            <option value="iv">Mejores IVs</option>
          </Select>
          <Textarea placeholder="Captura propia, OT original…" aria-label="Nota" />
        </Sample>

        <Sample job="seleccion" title="Pestañas, segmentado e interruptores" code="<Tabs> <Seg> <Toggle> <Checkbox>" app="wp" col>
          <Tabs
            tabs={[
              { key: "fixed", label: "Cómpralo ya", icon: "cart" },
              { key: "auction", label: "Subastas", icon: "gavel" },
              { key: "offer", label: "Ofertas", icon: "handshake" },
              { key: "trade", label: "Intercambios", icon: "swap" },
            ]}
            value={tab}
            onChange={setTab}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Seg
              options={[
                { key: "cozy", icon: "grid", title: "Cuadrícula" },
                { key: "list", icon: "list", title: "Lista" },
              ]}
              value={seg}
              onChange={setSeg}
            />
            <Seg
              options={[
                { key: "mon", label: "Pokémon", icon: "grid" },
                { key: "item", label: "Objeto", icon: "package" },
              ]}
              value={seg === "cozy" ? "mon" : "item"}
              onChange={(k) => setSeg(k === "mon" ? "cozy" : "list")}
            />
          </div>
          <div className="flex items-center gap-3">
            <Toggle on={toggle} onChange={setToggle} label="Solo shiny" />
            <Toggle on={false} onChange={() => {}} label="Deshabilitado" disabled />
            <span className="font-wp text-[0.8125rem] font-bold text-wp-fg-muted">Solo Shiny</span>
          </div>
          <Checkbox on={check} onChange={setCheck}>
            <RarityBadge rarity="epico" className="text-[0.78125rem]" />
          </Checkbox>
          <Checkbox on={false} onChange={() => {}} disabled>
            Deshabilitado
          </Checkbox>
        </Sample>

        <Sample title="Rango" code="<Range>" app="wp" col>
          <div className="w-full max-w-xs">
            <div className="mb-1.5 flex justify-between">
              <span className="font-wp text-[0.8125rem] font-semibold text-wp-fg-muted">Hasta</span>
              <span className="wp-num font-wp text-[0.84375rem] text-wp-accent-ink">
                ₽{number(range)}
              </span>
            </div>
            <Range
              min={500}
              max={60000}
              step={500}
              value={range}
              aria-label="Precio máximo"
              onChange={(e) => setRange(Number(e.target.value))}
            />
          </div>
        </Sample>
      </Section>

      <Section
        id="wp-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="Chip y NavBadge son las etiquetas genéricas; la rareza, los tipos y las insignias de ilustración tienen su propia sección más abajo. Panel es el contenedor translúcido por defecto de la app."
      >
        <Sample job="etiquetas" title="Chips y contadores" code="<Chip> · <NavBadge variant>" app="wp" col>
          <div className="flex flex-wrap gap-2">
            <Chip>Nivel 100</Chip>
            <Chip>Adamant</Chip>
            <Chip className="text-wp-violet-ink">
              <Icon name="handshake" size={12} />3 ofertas
            </Chip>
          </div>
          <div className="flex items-center gap-5 pr-2">
            {([
              ["info", "info"],
              ["warn", "warn"],
              ["bad", "bad"],
              ["accent", "accent"],
            ] as const).map(([v, label]) => (
              <span key={v} className="relative inline-flex font-wp text-[0.8125rem] font-bold text-wp-fg-muted">
                {label}
                <NavBadge variant={v}>3</NavBadge>
              </span>
            ))}
          </div>
        </Sample>

        <Sample job="paneles" title="Panel" code="<Panel>" app="wp" col>
          <Panel className="w-full max-w-md p-4">
            <p className="font-wp text-[0.84375rem] font-semibold text-wp-fg-muted">
              Blanco al 90% sobre el rosa de la página: el contenedor por defecto de la app.
            </p>
          </Panel>
        </Sample>

        <Sample title="Separador" code="<DividerLabel>" app="wp" col>
          <DividerLabel>Anuncios similares</DividerLabel>
        </Sample>
      </Section>

      <Section
        id="wp-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="Un diálogo con nombre accesible y una cápsula de confirmación."
      >
        <Sample
          job="dialogo"
          title="Diálogo"
          code="<Modal label>"
          app="wp"
          note={<>Todo diálogo lleva <code>label</code>: es su nombre accesible. Se abre con el botón y se cierra con Escape, con la equis o pulsando fuera.</>}
        >
          <Button variant="neutral" onClick={() => setModal(true)}>
            Abrir diálogo
          </Button>
          {modal && (
            <Modal label="Ejemplo de diálogo" onClose={() => setModal(false)}>
              <ModalHead title="Ejemplo de diálogo" sub="Así se ve la cabecera" onClose={() => setModal(false)} />
              <div className="flex flex-col gap-3 p-5">
                <p className="font-wp text-[0.84375rem] font-semibold text-wp-fg-muted">
                  El contenido va debajo de la cabecera; la acción principal, al pie.
                </p>
                <Button variant="accent" size="lg" onClick={() => setModal(false)}>
                  Entendido
                </Button>
              </div>
            </Modal>
          )}
        </Sample>

        <Sample
          job="avisos"
          title="Toast"
          code="toast(msg, kind) · <ToastHost />"
          app="wp"
          note="Cápsula de cristal con un punto de color según el tipo; se anuncia con aria-live polite y se retira sola."
        >
          <Button variant="neutral" onClick={() => toast("Anuncio guardado en tu lista")}>
            Guardar
          </Button>
          <Button variant="ghost" onClick={() => toast("No se pudo completar el pago", "error")}>
            Fallar
          </Button>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="wp-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="Tres medidores y un seguimiento de pasos: el depósito avanza por etapas, los IVs y las estadísticas se leen de un vistazo. El vacío dice qué ajustar."
      >
        <Sample
          job="progreso"
          title="Seguimiento del depósito"
          code="<Stepper steps current>"
          app="wp"
          note="El paso ACTUAL va en rosa (aquí estás); un paso HECHO va en verde (esto está liquidado). El escrow se apoya en esa división: un «Pago liberado» verde significa que el dinero se movió de verdad."
          col
        >
          <Stepper steps={ESCROW_STEPS} current={0} />
          <Stepper steps={ESCROW_STEPS} current={1} />
          <Stepper steps={ESCROW_STEPS} current={2} />
        </Sample>

        <Sample
          title="Medidor de IVs"
          code="<IVMeter ivs>"
          app="wp"
          note="Seis celdas, una por estadística, coloreadas SÓLO cuando ese IV merece atención: llena = 31 perfecto, a media luz = 25–30, apagada = por debajo. Ese triaje es todo el valor del componente — deja detectar un 6IV en la parrilla sin leer un solo número."
        >
          <div className="flex items-center gap-3">
            <IVMeter ivs={[31, 31, 31, 31, 31, 31]} />
            <span className="wp-num font-wp text-[0.75rem] text-wp-green-ink">100% · 6IV</span>
          </div>
          <div className="flex items-center gap-3">
            <IVMeter ivs={[31, 28, 15, 31, 22, 6]} />
            <span className="wp-num font-wp text-[0.75rem] text-wp-fg-muted">72%</span>
          </div>
        </Sample>

        <Sample title="Barras de estadística" code="<StatBar>" app="wp" col>
          <div className="grid w-full max-w-sm gap-2">
            {(["hp", "atk", "def", "spa", "spd", "spe"] as const).map((k, i) => (
              <StatBar key={k} statKey={k} value={[341, 200, 180, 296, 190, 260][i]} max={341} />
            ))}
          </div>
        </Sample>

        <Sample job="vacio" title="Vacío" code="<EmptyState>" app="wp" padded={false}>
          <div className="w-full">
            <EmptyState
              icon="filter"
              title="Sin resultados"
              body="Prueba a ajustar los filtros o el rango de precio."
            >
              <Button variant="neutral">
                <Icon name="refresh" size={14} />
                Restablecer
              </Button>
            </EmptyState>
          </div>
        </Sample>

        <Sample title="Carga" code="<Skeleton>" app="wp" col>
          <Skeleton className="h-[7.5rem] w-full rounded-wp" />
          <div className="flex gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-16" />
          </div>
        </Sample>
      </Section>

      <Section
        id="wp-dinero"
        kicker="Wigglypop"
        title="Dinero"
        lead={<><code>Price</code> existe porque un precio NUNCA es sólo texto formateado: el glifo ₽ va en teal (el color del dinero en este sistema, en su versión de texto) mientras la cifra va en tinta, y la cifra es tabular. Lo numérico que NO es dinero (un nivel, un IV) usa <code>.wp-num</code> directamente y no pasa por aquí — el ₽ teal es lo que hace que el dinero sea dinero.</>}
      >
        <Sample title="Precio" code="<Price amount size>" app="wp">
          <Price amount={9450} size={14} />
          <Price amount={9450} size={18} />
          <Price amount={41200} size={26} />
          <Price amount={184650} size={34} />
        </Sample>

        <Sample
          title="Tasación"
          code="<ValueBox>"
          app="wp"
          note="La ÚNICA superficie de la app que no es ni blanca ni rosa — y eso es justo lo que hace que «SmartRotom estima ₽X» se lea como una segunda opinión y no como el vendedor hablando. Es una fórmula determinista y publicada (IVs, nivel, rareza, shiny), no «IA»: llamar IA a un motor de reglas sería una mentira con la que luego carga el vendedor."
        >
          <ValueBox className="w-full max-w-md">
            <div className="mb-2 flex items-center gap-2">
              <Icon name="wand" size={16} className="text-wp-teal-ink" />
              <span className="font-wp text-[0.8125rem] font-bold text-wp-fg">Valoración SmartRotom</span>
            </div>
            <div className="flex items-baseline gap-2.5">
              <Price amount={12350} size={22} symbolClassName="text-wp-teal-ink" />
              <span className="font-wp text-[0.78125rem] font-bold text-wp-green-ink">
                −8% bajo la valoración
              </span>
            </div>
          </ValueBox>
        </Sample>

        <Sample
          title="Historial de precios"
          code="<PriceChart data>"
          app="wp"
          note="Los datos se DERIVAN de ventas reales completadas de la misma especie, no de una curva generada. Con menos de dos puntos no pinta nada: trazar una recta a través de una única venta insinuaría una tendencia inexistente."
          col
        >
          <div className="w-full max-w-md rounded-wp border-wp border-wp-line/24 bg-white p-4">
            <PriceChart data={[8200, 8600, 8400, 9100, 8900, 9600, 9450]} />
          </div>
          <div className="w-full max-w-md rounded-wp border-wp border-wp-line/24 bg-white p-4">
            <PriceChart data={[9450]} />
          </div>
        </Sample>
      </Section>

      <Section
        id="wp-rareza"
        kicker="Wigglypop"
        title="Rareza y Pokémon"
        lead="Las cuatro insignias que un comprador escanea en una parrilla de sesenta tarjetas. La palabra de rareza va sin caja, a propósito: en una parrilla una insignia enmarcada en cada tarjeta se convierte en ruido, y el color nunca va solo — la palabra siempre está escrita."
      >
        <Sample title="Rareza" code="<RarityBadge rarity>" app="wp">
          <RarityBadge rarity="comun" />
          <RarityBadge rarity="raro" />
          <RarityBadge rarity="epico" />
          <RarityBadge rarity="legendario" />
        </Sample>

        <Sample title="Insignias sobre la ilustración" code="<CornerBadge variant>" app="wp">
          <CornerBadge variant="shiny">
            <Icon name="sparkles" size={11} />
            SHINY
          </CornerBadge>
          <CornerBadge variant="legend">
            <Icon name="crown" size={11} filled />
            LEGENDARIO
          </CornerBadge>
          <CornerBadge variant="neutral">
            <Icon name="gavel" size={11} />
            Subasta
          </CornerBadge>
          <CornerBadge variant="accent">
            <Icon name="layers" size={11} />
            LOTE
          </CornerBadge>
        </Sample>

        <Sample title="Tipos" code="<TypeBadge type size>" app="wp">
          {["fire", "water", "grass", "electric", "psychic", "dragon", "fairy", "steel"].map((t) => (
            <TypeBadge key={t} type={t} />
          ))}
        </Sample>

        <Sample
          title="Valoración de vendedor"
          code="<Stars value>"
          app="wp"
          note={<><code>value={"{null}"}</code> no pinta NADA. Un vendedor nuevo de verdad no tiene valoración, y cinco estrellas vacías insinuarían un cero que nunca se ganó.</>}
        >
          <Stars value={4.9} />
          <Stars value={3} />
          <span className="font-wp text-[0.8125rem] font-semibold text-wp-fg-subtle">
            null → «Vendedor nuevo · sin valoraciones»
          </span>
        </Sample>

        <Sample title="Cuenta atrás de subasta" code="<Countdown endsAt>" app="wp">
          <Countdown endsAt={endsAt} />
          <span className="font-wp text-[0.75rem] font-semibold text-wp-fg-subtle">
            bajo una hora → se vuelve rosa y cuenta segundos
          </span>
        </Sample>
      </Section>

      <Section
        id="wp-confianza"
        kicker="Wigglypop"
        title="Confianza y depósito"
        lead="Cada sello aquí afirma un hecho que el backend puede DEMOSTRAR: la propiedad se verificó contra el PC vivo del vendedor al publicar, y el dinero está de verdad retenido en una cuenta StarBank. No existe un sello de «vendedor verificado» porque nada en el dominio verifica a un vendedor, y un sello que no significa nada es peor que ningún sello."
      >
        <Sample title="Sellos de confianza" code="<TrustBadges listing>" app="wp">
          <TrustBadges listing={{ escrow: true, kind: "mon" }} />
          <TrustBadges listing={{ escrow: true, kind: "item" }} />
        </Sample>
      </Section>

      <Section
        id="wp-tabla"
        kicker="Wigglypop"
        title="Tabla"
        lead="Una tabla con filas que se pueden activar con el teclado."
      >
        <Sample
          title="Tabla con filas de teclado"
          code="<TR onClick selected>"
          app="wp"
          col
          note="Una fila con acción entra en el orden de tabulación; Intro o Espacio la activan como un clic y los botones de dentro conservan sus propias teclas. La fila elegida lleva aria-selected."
        >
          <div className="w-full overflow-x-auto">
            <Table>
              <thead>
                <tr>
                  <TH>Anuncio</TH>
                  <TH>Precio</TH>
                </tr>
              </thead>
              <tbody>
                {["Garchomp", "Gengar", "Lucario"].map((n) => (
                  <TR key={n} selected={row === n} onClick={() => setRow(n)}>
                    <TD>{n}</TD>
                    <TD>{number(12000)} ₽</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </div>
        </Sample>
      </Section>
    </>
  )
}
