"use client"

import * as React from "react"
import {
  Bar,
  Button,
  Icon,
  IconButton,
  Menu,
  Modal,
  Mrz,
  Sheet,
  Skeleton,
  Sprite,
  TypePill,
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
  const [sheet, setSheet] = React.useState(false)
  const [menu, setMenu] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [marked, setMarked] = React.useState(false)

  return (
    <>
      <Section
        id="ps-botones"
        kicker="Primitivas"
        title="Botones"
        lead={<>Todo el cromo del escritorio vive sobre el azul noche y nada de él funciona sobre el papel: <code>Button</code> e <code>IconButton</code> son metal, y sólo las variantes <code>paper</code> y <code>line</code> son tinta. Tres alturas, 32, 40 y 48.</>}
      >
        <Sample
          job="variantes"
          title="Variantes"
          code='<Button variant="accent|neutral|soft|ghost|bad|paper|line" />'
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
          code='<Button variant="paper | line" />'
          app="ps"
          col
          note="Tinta sobre papel; al pasar el puntero toma la tinta profunda del capítulo. El foco sobre papel lo dibuja la regla del ámbito en tinta, nunca en oro."
        >
          <Leaf accent="oxblood">
            <Button variant="paper">
              <Icon name="play" className="h-3.5 w-3.5" />
              Ver repetición
            </Button>
            <Button variant="line" className="ml-2">
              Reintentar
            </Button>
          </Leaf>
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
        lead="La hoja es reglada, no de tarjetas: sólo el tipo de un Pokémon lleva etiqueta. Es papel y se muestra sobre una hoja."
      >
        <Sample
          job="etiquetas"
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

        <JobGap app="ps" job="paneles" />
      </Section>

      <Section
        id="ps-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead={<>Se portan a <code>document.body</code> y salen de <code>.ps-app</code>; <code>ThemedLayer</code> los devuelve al ámbito. <code>Modal</code> es cromo del escritorio; <code>Sheet</code> y <code>Menu</code> son papel.</>}
      >
        <Sample
          job="dialogo"
          title="Modal · Sheet · Menu"
          code="<Modal title onClose /> · <Sheet label onClose /> · <Menu label mode onClose />"
          app="ps"
          note="El Modal es la hoja de repetición: tarjeta azul noche con filete de oro. La Sheet es la hoja inferior de papel del móvil, y el Menu el panel de ajustes y atajos, anclado sobre la barra del libro. Escape o un clic fuera los cierran."
        >
          <Button variant="neutral" onClick={() => setModal(true)}>
            Abrir la hoja de repetición
          </Button>
          <Button variant="neutral" onClick={() => setSheet(true)}>
            Abrir la hoja de papel
          </Button>
          <Button variant="neutral" onClick={() => setMenu(true)}>
            Abrir el menú
          </Button>
          {modal && (
            <Modal title="REPETICIÓN · GIMNASIO ROCA" eyebrow="Repetición" onClose={() => setModal(false)}>
              <div className="p-[1.125rem]">
                <p className="font-ps text-[0.8125rem] leading-relaxed text-ps-chrome-muted">
                  La hoja es CROMO, no una página: tarjeta azul noche, filete de oro y tipografía de
                  mostrador.
                </p>
              </div>
            </Modal>
          )}
          {sheet && (
            <Sheet label="Hoja de ejemplo" title="Medalla Roca" onClose={() => setSheet(false)}>
              <p className="font-ps text-[0.8125rem] text-ps-ink-soft">
                Papel sobre el telón, con la misma tinta que el libro.
              </p>
            </Sheet>
          )}
          {menu && (
            <Menu label="Menú de ejemplo" mode="wide" onClose={() => setMenu(false)}>
              <p className="font-ps text-[0.8125rem] text-ps-ink-soft">Ajustes y atajos.</p>
            </Menu>
          )}
        </Sample>

        <JobGap app="ps" job="avisos" />
      </Section>

      <Section
        id="ps-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="La barra y el esqueleto son papel: tinta del documento a poca opacidad, nunca bloques grises."
      >
        <Sample
          job="progreso"
          title="Bar · sobre el papel"
          code="<Bar value max fill thin />"
          app="ps"
          col
          note="El ancho de la barra es un estilo en línea: es un número real del dato. Sin relleno propio, se tiñe con la tinta del capítulo; la opción existe para las barras por categoría de Logros, que llevan tintas fijas."
        >
          <Leaf accent="olive">
            <Bar value={6} max={8} label="Medallas del circuito de Fukitsu" />
            <div className="mt-3.5">
              <Bar value={41} thin fill="bg-ps-gild-lo" label="Progreso en ligas" />
            </div>
          </Leaf>
        </Sample>

        <Sample
          job="vacio"
          title="Skeleton · sobre el papel"
          code="<Skeleton />"
          app="ps"
          col
          note="El esqueleto es el papel mientras la tinta se seca, no un bloque gris: tinta del documento a poca opacidad."
        >
          <Leaf accent="plum">
            <Skeleton className="mb-2.5 h-[2.125rem]" />
            <Skeleton className="mb-2 h-[3.25rem]" />
            <Skeleton className="h-[3.25rem]" />
          </Leaf>
        </Sample>
      </Section>

      <Section
        id="ps-retratos"
        kicker="Pasaporte"
        title="Retratos y documento"
        lead="El retrato, la MRZ y los iconos del documento."
      >
        <Sample
          title="Sprite · sobre el papel"
          code="<Sprite dex name size />"
          app="ps"
          col
          note="Un retrato en píxeles montado en un aro con relieve, como una foto pegada en una página. Se resuelve por el manifiesto de sprites compartido, el mismo que usan el PC y la Pokédex. No usa el optimizador de imágenes: remuestrearía el pixel art."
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
          note="Dos líneas de 44 caracteres, cifras tabulares y NADA de saltos: una MRZ que se reflowea no es una MRZ. Bajo la lámpara UV se vuelve teal sobre teal. Es decoración oculta a los lectores de pantalla: sus datos se repiten en Identidad."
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
                Bajo la lámpara
              </p>
              <Mrz lines={PS_DEMO_MRZ} inspecting />
            </Leaf>
          </div>
        </Sample>

        <Sample
          title="Icon"
          code='<Icon name="shield" className="h-5 w-5" />'
          app="ps"
          note="Un mapa de SVG en línea. Todo glifo es un trazo de 2px con remates redondos a 24×24; el tamaño es una clase, no una prop."
        >
          <div className="flex flex-wrap items-center gap-4 text-ps-gild-hi">
            {(["shield", "scan", "medal", "crown", "trophy", "star", "idcard", "globe", "route", "book"] as const).map(
              (name) => (
                <span key={name} className="flex flex-col items-center gap-1.5">
                  <Icon name={name} className="h-[1.375rem] w-[1.375rem]" />
                  <span className="font-ps-mono text-[0.6875rem] text-ps-chrome-subtle">{name}</span>
                </span>
              ),
            )}
          </div>
        </Sample>
      </Section>
    </>
  )
}
