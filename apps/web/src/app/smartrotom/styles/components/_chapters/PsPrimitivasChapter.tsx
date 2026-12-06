"use client"

import * as React from "react"
import {
  Bar,
  Button,
  Card,
  CircuitTag,
  EmptyState,
  Folio,
  Icon,
  IconButton,
  InspectOverlay,
  Modal,
  Mrz,
  NavButton,
  Overlay,
  PageHead,
  PtsChip,
  RarityBadge,
  SectionLabel,
  Skeleton,
  Sprite,
  Stat,
  ToastHost,
  TypePill,
  VerifyBadge,
  toast,
} from "@/app/smartrotom/pasaporte/_components/ui"
import { JobGap, Sample, Section } from "../showcase-shared"
import { Leaf, PS_DEMO_MRZ } from "./ps-demo"

/**
 * The primitives in the canonical job order. The two-surface rule survives in the Sample
 * titles ("· sobre el papel") and in the Leaf staging: DESK specimens sit on the walnut,
 * PAPER specimens sit on a Leaf.
 */
export function PsPrimitivasChapter() {
  const [modal, setModal] = React.useState(false)
  const [overlay, setOverlay] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [marked, setMarked] = React.useState(false)
  const [verify, setVerify] = React.useState(false)
  const [inspect, setInspect] = React.useState(false)

  return (
    <>
      <Section
        id="ps-botones"
        kicker="Primitivas"
        title="Botones"
        lead={<>Todo el cromo del escritorio vive sobre el nogal y nada de él funciona sobre el papel: <code>Button</code>, <code>IconButton</code> y <code>NavButton</code> son metal, y sólo la variante <code>paper</code> es tinta. Tres alturas, 32, 40 y 48.</>}
      >
        <Sample
          job="variantes"
          title="Variantes"
          code='<Button variant="accent|neutral|soft|ghost|bad|paper" />'
          app="ps"
          note="La variante accent es ORO ESTAMPADO, y su etiqueta se va a casi negro: el pan de oro es una superficie CLARA, y el gris de cromo encima sería ilegible. La variante paper vive sobre el papel, más abajo."
        >
          <Button variant="accent">
            <Icon name="scan" className="h-4 w-4" />
            Inspección
          </Button>
          <Button variant="neutral">
            <Icon name="book" className="h-4 w-4" />
            Índice
          </Button>
          <Button variant="soft">Suave</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="bad">Anular sello</Button>
        </Sample>

        <Sample
          job="tamanos"
          title="Tamaños"
          code='size="sm" · "md" · "lg"'
          app="ps"
          note="Tres alturas fijas sobre la rejilla de cuatro: 32, 40 y 48. El tamaño medio es el de toda la app."
        >
          <Button variant="neutral" size="sm">
            Pequeño
          </Button>
          <Button variant="neutral" size="md">
            Medio
          </Button>
          <Button variant="neutral" size="lg">
            Grande
          </Button>
          <IconButton variant="neutral" size="sm" aria-label="Marcapáginas, pequeño">
            <Icon name="bookmark" className="h-4 w-4" />
          </IconButton>
          <IconButton variant="neutral" size="md" aria-label="Marcapáginas, medio">
            <Icon name="bookmark" className="h-4 w-4" />
          </IconButton>
          <IconButton variant="neutral" size="lg" aria-label="Marcapáginas, grande">
            <Icon name="bookmark" className="h-5 w-5" />
          </IconButton>
        </Sample>

        <Sample
          job="estados"
          title="Estados"
          code="<Button disabled /> · <IconButton pressed />"
          app="ps"
          note="Tab o cursor para ver foco y hover. Deshabilitado baja a la mitad, pierde el hover y no recibe puntero. El marcapáginas alterna de verdad: pulsado lleva aria-pressed."
        >
          <Button variant="neutral">Activo</Button>
          <Button variant="neutral" disabled>
            Deshabilitado
          </Button>
          <Button variant="accent" disabled>
            Deshabilitado
          </Button>
          <IconButton aria-label="Marcapáginas" pressed={marked} onClick={() => setMarked((v) => !v)}>
            <Icon name="bookmark" className="h-4 w-4" />
          </IconButton>
          <IconButton aria-label="Movimiento" pressed>
            <Icon name="sparkle" className="h-4 w-4" />
          </IconButton>
          <IconButton aria-label="Marcapáginas, deshabilitado" disabled>
            <Icon name="bookmark" className="h-4 w-4" />
          </IconButton>
        </Sample>

        <Sample
          job="cargando"
          title="Cargando"
          code="<Button loading />"
          app="ps"
          note="Cargando conserva el ancho y la etiqueta, y pone un indicador encima."
        >
          <Button
            variant="accent"
            loading={loading}
            onClick={() => {
              setLoading(true)
              window.setTimeout(() => setLoading(false), 1800)
            }}
          >
            Sellar documento
          </Button>
          <Button variant="neutral" loading>
            Sellando
          </Button>
        </Sample>

        <Sample
          title="Button · sobre el papel"
          code='<Button variant="paper" />'
          app="ps"
          col
          note="Tinta sobre papel; al pasar el puntero toma la tinta profunda del capítulo. El foco sobre papel lo dibuja la regla del ámbito en tinta, nunca en oro."
        >
          <Leaf accent="oxblood">
            <Button variant="paper">
              <Icon name="play" className="h-3.5 w-3.5" />
              Ver repetición
            </Button>
          </Leaf>
        </Sample>

        <Sample
          title="NavButton"
          code='<NavButton aria-label />'
          app="ps"
          note="El NavButton deshabilitado no se limita a atenuarse: PIERDE el reborde de oro, el relieve y el pan. El final del libro es un hecho físico, así que el botón deja de parecer metal en vez de simplemente apagarse."
        >
          <NavButton aria-label="Página anterior">
            <Icon name="chevL" className="h-[1.1875rem] w-[1.1875rem]" />
          </NavButton>
          <NavButton aria-label="Página siguiente" disabled>
            <Icon name="chevR" className="h-[1.1875rem] w-[1.1875rem]" />
          </NavButton>
        </Sample>
      </Section>

      <Section
        id="ps-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Pasaporte es un documento, no un formulario: no tiene campos ni selectores. Se anota aquí para que el hueco sea visible en la matriz."
      >
        <JobGap app="ps" job="campos" />

        <JobGap app="ps" job="seleccion" />
      </Section>

      <Section
        id="ps-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead={<>Los sellos pequeños de la hoja y la tarjeta que los contiene. <code>RarityBadge</code> es el único que lee un dato de verdad: <code>rarity</code> es el <strong>porcentaje real</strong> de jugadores que completaron ese logro, calculado sobre los logros reales de los jugadores, no una etiqueta guardada. Todo esto es papel y se muestra sobre una hoja.</>}
      >
        <Sample
          job="etiquetas"
          title="Puntos, rareza y circuito · sobre el papel"
          code="<PtsChip points /> · <RarityBadge rarity showPct /> · <CircuitTag />"
          app="ps"
          col
          note="Las bandas de rareza se leen como espera un jugador: cuantos menos la tengan, más rara. ≤5 % legendario · ≤15 % épico · ≤35 % raro · el resto común. El signo más del chip de puntos lleva el significado, no el color."
        >
          <Leaf accent="plum">
            <div className="flex flex-wrap items-center gap-3">
              <PtsChip points={25} />
              <PtsChip points={100} />
              <PtsChip points={10} size="sm" />
              <RarityBadge rarity={3} showPct />
              <RarityBadge rarity={12} showPct />
              <RarityBadge rarity={28} showPct />
              <RarityBadge rarity={71} showPct />
              <CircuitTag>Fukitsu</CircuitTag>
            </div>
          </Leaf>
        </Sample>

        <Sample
          title="TypePill · sobre el papel"
          code='<TypePill type="Eléctrico" />'
          app="ps"
          col
          note="Las tintas de tipo son la paleta clásica de Pokémon y NO son tintas de seguridad: no siguen el acento del capítulo. La etiqueta es blanca o casi negra según el contraste con cada fondo (4,5 o más en los 19 tipos). Van por estilo en línea desde un mapa literal, y las claves se normalizan sin acentos y en minúsculas porque el servidor manda los nombres como le apetece («Eléctrico», «electrico», «ELÉCTRICO» son un solo tipo)."
        >
          <Leaf accent="teal">
            <div className="flex flex-wrap items-center gap-2">
              {[
                "Normal",
                "Roca",
                "Planta",
                "Agua",
                "Fuego",
                "Eléctrico",
                "Veneno",
                "Psíquico",
                "Bicho",
                "Hielo",
                "Dragón",
                "Siniestro",
                "Hada",
                "Lucha",
                "Acero",
                "Fantasma",
                "Tierra",
                "Volador",
              ].map((t) => (
                <TypePill key={t} type={t} />
              ))}
              <TypePill type="Desconocido" />
            </div>
          </Leaf>
        </Sample>

        <Sample
          job="paneles"
          title="Card · Stat · sobre el papel"
          code="<Card /> · <Stat icon label value sub />"
          app="ps"
          col
          note="La tarjeta es un lavado blanco IMPRESO sobre la hoja, con un realce interior arriba: se lee como una zona más clara del mismo papel, no como una tarjeta apoyada encima. El Stat la usa y pone la cifra en Marcellus, siempre tabular."
        >
          <Leaf accent="teal">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Stat icon="foot" label="Distancia" value="182,4" sub="km recorridos" />
              <Stat icon="clock" label="Juego" value="214 h" sub="38 min" />
              <Stat icon="swords" label="Combates" value="412" sub="41 victorias" />
            </div>
            <Card className="mt-2.5">
              <p className="text-[0.75rem] text-ps-ink-soft">
                Una <code className="font-ps-mono text-[0.6875rem]">Card</code> vacía, para lo que no es
                una cifra.
              </p>
            </Card>
          </Leaf>
        </Sample>
      </Section>

      <Section
        id="ps-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead={<>Se portan a <code>document.body</code> y salen de <code>.ps-app</code>; <code>ThemedLayer</code> los devuelve al ámbito. Son cromo del escritorio, no papel.</>}
      >
        <Sample
          job="dialogo"
          title="Modal · Overlay"
          code="<Modal title onClose /> · <Overlay onClose />"
          app="ps"
          note={<>Se portan a <code>document.body</code> y por tanto SALEN de <code>.ps-app</code>, donde toda variable del sistema deja de existir. <code>ThemedLayer</code> es lo que los devuelve al ámbito: reaplica la clase con <code>display: contents</code> y copia el ornamento y el movimiento de la raíz viva, para que cambiar el ornamento con la hoja abierta también repinte la hoja. El telón es la tinta azul noche al 78 %.</>}
        >
          <Button variant="neutral" onClick={() => setModal(true)}>
            Abrir la hoja de repetición
          </Button>
          <Button variant="neutral" onClick={() => setOverlay(true)}>
            Abrir el telón
          </Button>
          {overlay && (
            <Overlay onClose={() => setOverlay(false)} label="Telón de ejemplo">
              <div className="rounded-2xl border border-ps-gild/18 bg-ps-desk-lo p-6 text-center">
                <p className="font-ps text-[0.8125rem] text-ps-chrome-muted">
                  El telón solo oscurece; el contenido es tuyo.
                </p>
                <Button variant="accent" className="mt-3" onClick={() => setOverlay(false)}>
                  Cerrar
                </Button>
              </div>
            </Overlay>
          )}
          {modal && (
            <Modal title="REPETICIÓN · GIMNASIO ROCA" onClose={() => setModal(false)}>
              <div className="p-[1.125rem]">
                <p className="font-ps text-[0.8125rem] leading-relaxed text-ps-chrome-muted">
                  La hoja es CROMO, no una página: tarjeta azul noche, filete de oro y tipografía de
                  mostrador. Pintarla de papel la convertiría en una hoja suelta del libro, que es
                  precisamente lo que no es.
                </p>
              </div>
            </Modal>
          )}
        </Sample>

        <Sample
          job="avisos"
          title="Toast"
          code="toast(msg, kind) · <ToastHost />"
          app="ps"
          note="El aviso toma el color de su punto según el tipo."
        >
          <Button variant="neutral" onClick={() => toast("Documento sellado · Gobierno de Teras")}>
            Lanzar un aviso
          </Button>
          <Button variant="neutral" onClick={() => toast("Sello pendiente de revisión", "warn")}>
            Aviso de atención
          </Button>
          <Button variant="neutral" onClick={() => toast("No se pudo sellar el documento", "error")}>
            Aviso de error
          </Button>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="ps-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="La barra, el esqueleto y el vacío son papel: tinta del documento a poca opacidad, nunca bloques grises."
      >
        <Sample
          job="progreso"
          title="Bar · SectionLabel · sobre el papel"
          code="<Bar value max fill /> · <SectionLabel count />"
          app="ps"
          col
          note="El ancho de la barra es un estilo en línea: es un número real del dato, y una clase de ancho con el porcentaje interpolado no compilaría jamás — es el caso en que el estilo en línea es lo correcto. Sin relleno propio, se tiñe con el degradado del capítulo; la opción existe para las barras por categoría de Logros, que llevan tintas fijas."
        >
          <Leaf accent="olive">
            <SectionLabel count="6 / 8">Circuito de Fukitsu</SectionLabel>
            <Bar value={6} max={8} label="Medallas del circuito de Fukitsu" />
            <div className="mt-3.5">
              <SectionLabel count="41 %">Ligas</SectionLabel>
              <Bar value={41} thin fill="bg-ps-gild-lo" label="Progreso en ligas" />
            </div>
          </Leaf>
        </Sample>

        <Sample
          job="vacio"
          title="Skeleton · EmptyState · sobre el papel"
          code="<Skeleton /> · <EmptyState icon title sub />"
          app="ps"
          col
          note="El esqueleto es el papel mientras la tinta se seca, no un bloque gris: el esqueleto es tinta del documento a poca opacidad. El vacío se declara con honestidad — una hoja en blanco, rotulada."
        >
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
            <Leaf accent="plum">
              <Skeleton className="mb-2.5 h-[2.125rem]" />
              <Skeleton className="mb-2 h-[3.25rem]" />
              <Skeleton className="h-[3.25rem]" />
            </Leaf>
            <Leaf accent="teal" className="min-h-[10.75rem]">
              <EmptyState
                icon="globe"
                title="Sin sellos todavía"
                sub="Viaja por las regiones y gana medallas para estampar tu bitácora."
              />
            </Leaf>
          </div>
        </Sample>
      </Section>

      <Section
        id="ps-retratos"
        kicker="Pasaporte"
        title="Retratos y documento"
        lead={<><code>Paper</code> es la hoja (guilloché, grano, foxing y la sombra del lomo); <code>PageHead</code> es su membrete; <code>Folio</code> es el mobiliario del pie. Ninguna de las tres sabe en qué capítulo está: el acento les llega por una variable de capítulo desde la raíz de la página. Además, el retrato, la MRZ, los iconos y el sello y la lámpara del mostrador.</>}
      >
        <Sample
          title="PageHead · sobre el papel"
          code="<PageHead eyebrow title accent />"
          app="ps"
          col
          note="El filete que sale de la ceja y se desvanece, el título en Marcellus y la regla de oro debajo. La propiedad de acento tiñe las últimas palabras del título con la tinta del capítulo."
        >
          <Leaf accent="plum">
            <PageHead eyebrow="Colección" title="Logros" accent="del Entrenador" />
          </Leaf>
        </Sample>

        <Sample
          title="Folio · sobre el papel"
          code='<Folio side page onIndex />'
          app="ps"
          col
          note="El número y la autoridad emisora van en la esquina EXTERIOR (donde los busca el pulgar) y la vuelta al índice en la INTERIOR, para que no choquen nunca a través del lomo. Es absoluto: aquí se ve dentro de una hoja con altura fijada a propósito."
        >
          <Leaf accent="gild" className="h-[8.125rem]">
            <Folio side="right" page="07" onIndex={() => toast("Al Índice")} />
          </Leaf>
        </Sample>

        <Sample
          title="Sprite · sobre el papel"
          code="<Sprite dex name size />"
          app="ps"
          col
          note="Un retrato en píxeles montado en un aro con relieve, como una foto pegada en una página. Se resuelve por el manifiesto de sprites compartido (identificador, forma y paleta), el mismo que usan el PC y la Pokédex — y se SUSCRIBE al almacén en vez de leerla una vez, para que un equipo entero se rellene cuando llega el manifiesto en lugar de quedarse en blanco. No usa el optimizador de imágenes: remuestrearía el pixel art."
        >
          <Leaf accent="teal">
            <div className="flex flex-wrap items-center gap-4">
              <Sprite dex={94} name="Gengar" size={72} />
              <Sprite dex={6} name="Charizard" size={72} />
              <Sprite dex={448} name="Lucario" size={72} />
              <Sprite dex={0} name="Sin sprite" size={72} />
            </div>
          </Leaf>
        </Sample>

        <Sample
          title="Mrz · sobre el papel"
          code="<Mrz lines inspecting />"
          app="ps"
          col
          note="OCR-B en espíritu: tracking ancho, cifras tabulares, una línea por fila y NADA de saltos — una MRZ que se reflowea no es una MRZ. Bajo el escáner se vuelve teal sobre teal, que es la página diciendo «esto es lo que se está leyendo». Las dos líneas de 44 caracteres se componen a partir de campos reales: nombre, región, id derivado, año de alta, medallas y completitud. Los chevrones SON el relleno — para eso están. Es decoración oculta a los lectores de pantalla: sus datos se repiten en Identidad."
        >
          <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-2">
            <Leaf accent="oxblood" className="flex flex-col">
              <p className="mb-2 font-ps-mono text-[0.6875rem] uppercase tracking-[.2em] text-ps-ink-faint">
                En reposo
              </p>
              <Mrz lines={PS_DEMO_MRZ} />
            </Leaf>
            <Leaf accent="oxblood" className="flex flex-col">
              <p className="mb-2 font-ps-mono text-[0.6875rem] uppercase tracking-[.2em] text-ps-ink-faint">
                Bajo inspección
              </p>
              <Mrz lines={PS_DEMO_MRZ} inspecting />
            </Leaf>
          </div>
        </Sample>

        <Sample
          title="Icon"
          code='<Icon name="shield" className="h-5 w-5" />'
          app="ps"
          note="Un mapa de SVG en línea, sin dependencias de otras librerías de iconos. Todo glifo es un trazo de 2px con remates redondos a 24×24 para que se lean como un solo juego grabado; la estrella es la excepción y va macizo, porque una estrella trazada a 20px sobre una moneda se lee como un garabato. El tamaño es una clase, no una prop."
        >
          <div className="flex flex-wrap items-center gap-4 text-ps-gild-hi">
            {(
              [
                "shield",
                "scan",
                "medal",
                "crown",
                "trophy",
                "star",
                "idcard",
                "plane",
                "globe",
                "route",
                "rotom",
                "book",
              ] as const
            ).map((name) => (
              <span key={name} className="flex flex-col items-center gap-1.5">
                <Icon name={name} className="h-[1.375rem] w-[1.375rem]" />
                <span className="font-ps-mono text-[0.6875rem] text-ps-chrome-subtle">{name}</span>
              </span>
            ))}
          </div>
        </Sample>

        <Sample
          title="VerifyBadge · InspectOverlay"
          code="<VerifyBadge show /> · <InspectOverlay show />"
          app="ps"
          note="Los dos van fijos a la ventana: pertenecen al mostrador, no al documento. Aquí se conmutan de verdad — pulsa y mira la esquina superior derecha de la ventana, que es donde aterrizan en la app real. La teja holográfica y el haz se paran cuando el movimiento está apagado."
        >
          <Button variant={verify ? "accent" : "neutral"} aria-pressed={verify} onClick={() => setVerify((v) => !v)}>
            <Icon name="shield" className="h-4 w-4" />
            {verify ? "Ocultar sello" : "Mostrar VERIFICADO"}
          </Button>
          <Button variant={inspect ? "accent" : "neutral"} aria-pressed={inspect} onClick={() => setInspect((v) => !v)}>
            <Icon name="scan" className="h-4 w-4" />
            {inspect ? "Apagar la lámpara" : "Encender la lámpara"}
          </Button>
          <VerifyBadge show={verify} />
          <InspectOverlay show={inspect} />
        </Sample>
      </Section>
    </>
  )
}
