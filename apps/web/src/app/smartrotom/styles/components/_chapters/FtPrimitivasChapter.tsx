"use client"

import * as React from "react"
import { JobGap, Sample, Section } from "../showcase-shared"
import {
  Avatar,
  Button,
  Card,
  CardFlat,
  Chip,
  Divider,
  EmptyState,
  Field,
  Input,
  MetaInput,
  Meta,
  Pill,
  Select,
  Skeleton,
  Stat,
  Tag,
  Textarea,
  Toggle,
  Modal,
  ToastHost,
  toast,
} from "../../../furrettoday/_components/ui"

export function FtPrimitivasChapter() {
  const [active, setActive] = React.useState("meta")
  const [published, setPublished] = React.useState(true)
  const [featured, setFeatured] = React.useState(false)
  const [modalOpen, setModalOpen] = React.useState(false)

  return (
    <>
      <Section
        id="ft-botones"
        kicker="Primitivas"
        title="Botones"
        lead="Contorno de tinta, sombra dura y, al pasar por encima, la losa entera se desplaza arriba-izquierda mientras la sombra crece: como si la levantaras del papel."
      >
        <Sample
          title="Variantes"
          code='variant="accent" | "neutral" | "soft" | "ghost" | "bad" | "ink" | "cyan"'
          app="ft"
          job="variantes"
          note={<>La acción principal es <code>accent</code> (rosa, etiqueta de tinta); <code>neutral</code> es la amarilla de la casa. <code>ink</code> y <code>cyan</code> son extras con nombre. <code>ghost</code> es la única que no se levanta: no tiene sombra que crecer.</>}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent">Suscribirme</Button>
            <Button variant="neutral">Leer →</Button>
            <Button variant="soft">Guardar borrador</Button>
            <Button variant="ghost">← Portada</Button>
            <Button variant="bad">Borrar</Button>
            <Button variant="ink">Guardar</Button>
            <Button variant="cyan">Compartir</Button>
          </div>
        </Sample>

        <Sample
          title="Tamaños"
          code='size="sm" | "md" | "lg"'
          app="ft"
          job="tamanos"
          note="Furret es grande a propósito: 40, 48 y 56 px de alto."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="neutral" size="sm">Pequeño · 40</Button>
            <Button variant="neutral" size="md">Mediano · 48</Button>
            <Button variant="accent" size="lg">
              Leer la portada → · 56
            </Button>
          </div>
        </Sample>

        <Sample
          title="Estados"
          code="rest · disabled"
          app="ft"
          job="estados"
          note="Tab o cursor para ver foco y hover: el estado vivo es el propio del botón. Desactivado baja a la mitad de opacidad y no se levanta."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent">En reposo</Button>
            <Button variant="neutral">En reposo</Button>
            <Button variant="ghost">← Portada</Button>
            <Button variant="accent" disabled>Sin cambios</Button>
            <Button variant="neutral" disabled>Sin cambios</Button>
            <Button variant="ghost" disabled>← Portada</Button>
          </div>
        </Sample>

        <Sample
          title="Cargando"
          code="loading"
          app="ft"
          job="cargando"
          note="Cargando mantiene el ancho de la etiqueta, la oculta y centra un spinner."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent" loading>Publicando</Button>
            <Button variant="neutral" loading>Cargando</Button>
            <Button variant="soft" loading>Guardando</Button>
          </div>
        </Sample>

        <Sample
          title="Sólo icono"
          code="iconOnly · aria-label"
          app="ft"
          note="Cuadrado a la altura del tamaño: 40, 48 y 56 px. Lleva siempre aria-label, porque el glifo no tiene texto."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" size="sm" iconOnly aria-label="Borrar comentario"><span aria-hidden="true">✕</span></Button>
            <Button variant="neutral" size="md" iconOnly aria-label="Borrar noticia"><span aria-hidden="true">✕</span></Button>
            <Button variant="accent" size="lg" iconOnly aria-label="Siguiente"><span aria-hidden="true">→</span></Button>
          </div>
        </Sample>
      </Section>

      <Section
        id="ft-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Los campos son píldoras con sombra dura; el interruptor y el chip eligen sin escribir."
      >
        <Sample
          title="Campos"
          code="Input · Textarea · Select · MetaInput"
          app="ft"
          job="campos"
          note={<><code>MetaInput</code> es la versión con esquinas y siempre mide 40: una rejilla de ocho píldoras se leería como un montón de pastillas. Con el foco por teclado se dibuja el anillo de tinta de la app, y el borde se vuelve rosa.</>}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Buscar en el número…" />
            <Select defaultValue="recientes">
              <option value="recientes">Más recientes</option>
              <option value="leidos">Más leídos</option>
            </Select>
            <Textarea placeholder="Una frase: qué cuentas." rows={2} />
            <MetaInput placeholder="Autor/a" />
          </div>
        </Sample>

        <Sample
          title="Selección"
          code="Toggle · Chip active"
          app="ft"
          job="seleccion"
          note={<>El interruptor es una casilla real dibujada como pastilla sellada: el <code>input</code> sigue en el DOM para que se pueda tabular y se anuncie. El <code>Chip</code> filtra (es un botón, lleva <code>aria-pressed</code>) y el activo lleva tinta sobre rosa.</>}
        >
          <div className="flex flex-wrap items-center gap-4">
            <Toggle
              checked={published}
              label="Publicada"
              variant="cyan"
              onChange={() => setPublished((v) => !v)}
            />
            <Toggle
              checked={featured}
              label="Destacada"
              variant="pink"
              onChange={() => setFeatured((v) => !v)}
            />
            <Toggle checked label="Bloqueada" variant="cyan" onChange={() => undefined} disabled />
            <Toggle checked={false} label="Bloqueada" variant="pink" onChange={() => undefined} disabled />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {["meta", "comunidad", "torneos", "guías"].map((c) => (
              <Chip key={c} active={active === c} onClick={() => setActive(c)}>
                {c}
              </Chip>
            ))}
            <Chip disabled>archivo</Chip>
            <Chip active disabled>
              cerrado
            </Chip>
          </div>
        </Sample>

        <Sample
          title="Tamaños y desactivados"
          code='size="sm" | "md" | "lg" · disabled'
          app="ft"
          note="40, 48 (por defecto) y 56 px de alto. Desactivado baja a la mitad de opacidad."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Pequeño · 40">
              <Input size="sm" placeholder="Buscar…" />
            </Field>
            <Field label="Mediano · 48">
              <Input size="md" placeholder="Buscar…" />
            </Field>
            <Field label="Grande · 56">
              <Input size="lg" placeholder="Buscar…" />
            </Field>
            <Field label="Desactivado">
              <Input placeholder="No disponible" disabled />
            </Field>
            <Field label="Select · 40">
              <Select size="sm" defaultValue="a">
                <option value="a">Más recientes</option>
              </Select>
            </Field>
            <Field label="Select desactivado">
              <Select defaultValue="a" disabled>
                <option value="a">Más recientes</option>
              </Select>
            </Field>
            <Field label="Textarea · 48">
              <Textarea size="md" rows={2} placeholder="Una frase." />
            </Field>
            <Field label="Textarea desactivada">
              <Textarea rows={2} placeholder="No disponible" disabled />
            </Field>
          </div>
        </Sample>
      </Section>

      <Section
        id="ft-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="La píldora es el antetítulo que va encima de toda portada. La variante puede ser un DATO (el acento de un artículo), así que sale de mapas literales de clase, nunca de una plantilla. Las tarjetas tienen dos pesos: la de revista y la plana."
      >
        <Sample
          title="Píldoras"
          code='variant={accent | ok | warn | bad | info | neutral | ink | pink… | paper} · live'
          app="ft"
          job="etiquetas"
          note={<>Los valores de significado (<code>accent</code>, <code>ok</code>, <code>warn</code>, <code>bad</code>, <code>info</code>, <code>neutral</code>) marcan estados, como destacada, publicada o borrador. Los colores con nombre identifican secciones. <code>paper</code> y <code>neutral</code> llevan borde porque, sin él, desaparecerían sobre el papel. Rosa y morado llevan tinta, no blanco.</>}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Pill variant="ink">Portada</Pill>
            <Pill variant="pink">Meta</Pill>
            <Pill variant="cyan">Comunidad</Pill>
            <Pill variant="yellow">Filtración</Pill>
            <Pill variant="purple">Torneos</Pill>
            <Pill variant="orange">Fan Art</Pill>
            <Pill variant="lime">Guías</Pill>
            <Pill variant="paper">17 · MAY</Pill>
            <Pill variant="pink" live>
              En directo
            </Pill>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Pill variant="accent">Destacada</Pill>
            <Pill variant="ok">Publicada</Pill>
            <Pill variant="warn">Borrador</Pill>
            <Pill variant="bad">Error</Pill>
            <Pill variant="info">Info</Pill>
            <Pill variant="neutral">Archivada</Pill>
          </div>
        </Sample>

        <Sample title="Card · CardFlat" code="Card lift · CardFlat · Divider" app="ft" job="paneles">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card lift className="p-5">
              <div className="font-ft-display text-2xl leading-none">Card lift</div>
              <p className="font-ft-deck mt-1 text-base italic text-ft-deck">
                Se levanta al pasar por encima.
              </p>
            </Card>
            <CardFlat className="p-5">
              <div className="font-ft-display text-2xl leading-none">CardFlat</div>
              <Divider />
              <Meta>Sin sombra · barra lateral</Meta>
            </CardFlat>
          </div>
        </Sample>

        <Sample title="Tag" code="Tag" app="ft" note={<>El <code>Tag</code> sólo etiqueta: no se pulsa.</>}>
          <div className="flex flex-wrap items-center gap-2">
            <Tag>#furret</Tag>
            <Tag>#competitivo</Tag>
          </div>
        </Sample>
      </Section>

      <Section
        id="ft-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="La ventana es un cartel con contorno de tinta sobre un velo oscuro; el aviso es una píldora de tinta que aparece abajo y se va sola."
      >
        <Sample
          title="Ventana"
          code="Modal open onClose label"
          app="ft"
          job="dialogo"
          note="Se cierra con Escape, con la equis o pulsando el velo, y el foco vuelve al botón que la abrió."
        >
          <Button variant="neutral" onClick={() => setModalOpen(true)}>
            Abrir ventana
          </Button>
          <Modal open={modalOpen} onClose={() => setModalOpen(false)} label="Ejemplo de ventana">
            <div className="p-8">
              <h3 className="font-ft-display text-3xl leading-none">¿Publicamos el número?</h3>
              <p className="font-ft-deck mt-2 text-lg italic text-ft-deck">
                Saldrá en la portada en cuanto confirmes.
              </p>
              <div className="mt-5 flex gap-2">
                <Button variant="accent" onClick={() => setModalOpen(false)}>
                  Publicar
                </Button>
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancelar
                </Button>
              </div>
            </div>
          </Modal>
        </Sample>

        <Sample
          title="Aviso"
          code="toast(msg, kind) · ToastHost"
          app="ft"
          job="avisos"
          note="Dos aspectos: tinta para lo que sale bien y naranja para los fallos."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="neutral" onClick={() => toast.success("Número publicado.")}>
              Aviso correcto
            </Button>
            <Button variant="soft" onClick={() => toast("No hemos podido guardar.", "error")}>
              Aviso de fallo
            </Button>
          </div>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="ft-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="Furret carga el número y Furret te dice cuando no hay nada. Progreso no tiene: el papel se imprime de una vez."
      >
        <JobGap app="ft" job="progreso" />

        <Sample
          title="Vacío y carga"
          code="Skeleton · ft-skel · EmptyState title message actionLabel onAction"
          app="ft"
          job="vacio"
          note="El esqueleto también lleva contorno de tinta. Nunca se rellena un hueco con datos falsos: si la API no lo tiene, aquí no hay nada que enseñar."
        >
          <div className="grid gap-3">
            <Skeleton className="h-[11.25rem] w-full" />
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-6 w-1/3" />
          </div>
          <div className="mt-4">
            <EmptyState
              title="¡VAYA, NADA!"
              message="Furret ha buscado por todo el número y no encuentra nada con esos filtros."
              actionLabel="Reiniciar búsqueda"
              onAction={() => undefined}
            />
          </div>
        </Sample>
      </Section>

      <Section
        id="ft-avatares"
        kicker="Furret Today"
        title="Avatares y cifras"
        lead="La misma persona sale siempre del mismo color; las cifras llevan el color de su sección."
      >
        <Sample
          title="Avatares"
          code="Avatar name size"
          app="ft"
          note="El color se calcula con un hash del nombre, así que la misma persona sale siempre del mismo color — vía los mapas literales, nunca una clase interpolada."
        >
          <div className="flex items-center gap-3">
            <Avatar name="Lúa Caminante" size={56} />
            <Avatar name="Iván Greninja" size={56} />
            <Avatar name="Marisol Cyndaquil" size={56} />
            <Avatar name="Nidotina" size={56} />
          </div>
        </Sample>

        <Sample title="Cifras" code="Stat · variant" app="ft">
          <div className="flex flex-wrap gap-2">
            <Stat label="Total" value={11} variant="cyan" />
            <Stat label="Public." value={7} variant="lime" />
            <Stat label="Destac." value={1} variant="pink" />
            <Stat label="Borrad." value={4} variant="yellow" />
          </div>
        </Sample>
      </Section>
    </>
  )
}
