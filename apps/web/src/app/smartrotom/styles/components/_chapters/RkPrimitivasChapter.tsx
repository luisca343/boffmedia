"use client"

import * as React from "react"
import {
  AuthorLine,
  Avatar,
  Button,
  CharRing,
  EmptyState,
  FeedSkeleton,
  Icon,
  Input,
  Modal,
  Pill,
  RookerMark,
  SearchBar,
  SectionTitle,
  SegTabs,
  Skeleton,
  SubHeader,
  ToastHost,
  Textarea,
  Verified,
  toast,
} from "@/app/smartrotom/rooker/_components/ui"
import { JobGap, Sample, Section } from "../showcase-shared"
import { RK_DEMO_AUTHOR } from "./rk-demo"

export function RkPrimitivasChapter() {
  const [tab, setTab] = React.useState<"parati" | "siguiendo">("parati")
  const [chars, setChars] = React.useState(212)
  const [modalOpen, setModalOpen] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [handle, setHandle] = React.useState("ficus")
  const [bio, setBio] = React.useState("")

  return (
    <>
      <Section
        id="rk-botones"
        kicker="Primitivas"
        title="Botones"
        lead={
          <>
            Cinco voces (<code>accent</code>, <code>neutral</code>, <code>soft</code>,{" "}
            <code>ghost</code> y <code>bad</code>) y una forma: todo control es una píldora de 32, 36
            o 44px. <code>follow</code> y <code>following</code> son dos extras con nombre y no un
            booleano, porque son botones distintos: «Seguir» es tinta maciza sobre el lienzo y
            «Siguiendo» es un contorno que se pone rojo al pasar por encima — la única forma de dejar
            de seguir. La etiqueta del acento es siempre tinta oscura, en los seis acentos.
          </>
        }
      >
        <Sample
          job="variantes"
          title="Variantes"
          code='<Button variant="accent" | "neutral" | "soft" | "ghost" | "bad" | "follow" | "following" />'
          app="rk"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent">Trinar</Button>
            <Button variant="neutral">Cancelar</Button>
            <Button variant="soft">Sugerir</Button>
            <Button variant="ghost">Editar perfil</Button>
            <Button variant="bad">Borrar trino</Button>
            <Button variant="follow">Seguir</Button>
            <Button variant="following">Siguiendo</Button>
          </div>
        </Sample>

        <Sample job="tamanos" title="Tamaños" code='<Button size="sm" | "md" | "lg" />' app="rk" note="Alturas de 32, 36 y 44px. md es el tamaño por defecto.">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent" size="sm">Pequeño</Button>
            <Button variant="accent" size="md">Mediano</Button>
            <Button variant="accent" size="lg">Grande</Button>
            <Button variant="neutral" size="md" iconOnly aria-label="Buscar">
              <Icon name="search" size={16} />
            </Button>
          </div>
        </Sample>

        <Sample
          job="estados"
          title="Estados"
          code="<Button /> · <Button disabled />"
          app="rk"
          note="Tab o cursor para ver foco y hover. Desactivado baja a la mitad de opacidad, sin hover y sin clics. Rooker no tiene botón de alternar, así que no hay estado pulsado."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent">Publicar</Button>
            <Button variant="accent" disabled>Publicar</Button>
            <Button variant="ghost">Editar perfil</Button>
            <Button variant="ghost" disabled>Editar perfil</Button>
          </div>
        </Sample>

        <Sample
          job="cargando"
          title="Cargando"
          code="<Button loading />"
          app="rk"
          note="Cargando conserva el ancho: la etiqueta sigue en la maqueta pero invisible, y el botón queda con aria-busy."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="accent" loading={saving} onClick={() => { setSaving(true); setTimeout(() => setSaving(false), 1500) }}>
              {saving ? "Publicando…" : "Pulsa para publicar"}
            </Button>
            <Button variant="accent" loading>Publicando…</Button>
          </div>
        </Sample>

        <Sample
          title="El acento se atenúa con filtro, no con color"
          code="hover:brightness-[.92]"
          app="rk"
          note="El fondo es rgb(var(--rk-accent)), una custom property viva. Chromium deja varada una transición de color cuyo extremo es un var() — el botón se queda a medio fundido. El brillo lo aplica el compositor y esquiva el bug entero."
        >
          <Button variant="accent">Pasa el ratón por encima</Button>
        </Sample>
      </Section>

      <Section
        id="rk-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="El campo se llena del color de tarjeta en reposo y salta al lienzo con borde de acento al enfocarse: se «levanta» del rail en lugar de brillar. Con el teclado, además, lo rodea el anillo de foco de la app. Mide 44px y el aspa de limpiar tiene 24px de zona de pulsación. La selección es una sola pieza, SegTabs."
      >
        <Sample
          job="campos"
          title="Input y Textarea"
          code='<Input size="sm" | "md" | "lg" invalid /> · <Textarea rows />'
          app="rk"
          note="Alturas de 32, 36 y 44px, igual que Button; el área de texto es una altura mínima. El foco lo dibuja el anillo de la app y el borde de acento se suma encima, nunca lo sustituye. Inválido pone el borde en rojo y aria-invalid; desactivado baja a la mitad de opacidad."
        >
          <div className="grid w-full max-w-md gap-2.5">
            <Input size="sm" aria-label="Pequeño" placeholder="Pequeño, 32px" />
            <Input aria-label="Identificador" value={handle} onChange={(e) => setHandle(e.target.value)} />
            <Input size="lg" aria-label="Grande" placeholder="Grande, 44px" />
            <Input invalid aria-label="Con error" defaultValue="no valido!" />
            <Input disabled aria-label="Desactivado" placeholder="Desactivado" />
            <Textarea rows={3} aria-label="Biografía" placeholder="Cuenta algo de ti" value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
        </Sample>

        <Sample title="SearchBar" code="<SearchBar onChange />" app="rk">
          <SearchBar />
        </Sample>

        <Sample
          job="seleccion"
          title="SegTabs"
          code="<SegTabs tabs active onChange />"
          app="rk"
          padded={false}
          note="La barra activa (38×4) es más estrecha que la pestaña a propósito: subraya la etiqueta, no selecciona un segmento."
        >
          <SegTabs
            active={tab}
            onChange={setTab}
            tabs={[
              { key: "parati", label: "Para ti" },
              { key: "siguiendo", label: "Siguiendo" },
            ]}
          />
        </Sample>
      </Section>

      <Section
        id="rk-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="Una sola etiqueta, Pill, con los seis tonos. Rooker no tiene panel ni tarjeta propios: las tarjetas del nido se componen en cada pantalla."
      >
        <Sample
          job="etiquetas"
          title="Pill"
          code='<Pill variant="accent" | "ok" | "warn" | "bad" | "info" | "neutral" />'
          app="rk"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Pill variant="accent">
              <Icon name="plus" size={10} /> Captura
            </Pill>
            <Pill variant="ok">Retrino</Pill>
            <Pill variant="warn">Próximamente</Pill>
            <Pill variant="bad">
              <span className="h-1.5 w-1.5 rounded-full bg-rk-bad" aria-hidden="true" /> En vivo
            </Pill>
            <Pill variant="info">★ Shiny</Pill>
            <Pill variant="neutral">Neutra</Pill>
          </div>
        </Sample>

        <JobGap app="rk" job="paneles" />
      </Section>

      <Section
        id="rk-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="Una ventana y una cápsula: Modal para lo que pide atención y toast para confirmar sin interrumpir."
      >
        <Sample job="dialogo" title="Modal" code="<Modal open onClose label />" app="rk" note="Cierra con Escape, con el fondo o con el botón. El foco queda atrapado dentro y vuelve al disparador.">
          <Button variant="neutral" onClick={() => setModalOpen(true)}>Abrir</Button>
          <Modal open={modalOpen} onClose={() => setModalOpen(false)} label="Ejemplo de ventana">
            <div className="space-y-3 p-5">
              <h2 className="text-[1.0625rem] font-extrabold text-rk-fg">Ejemplo de ventana</h2>
              <p className="text-[0.875rem] text-rk-fg-muted">Una ventana de Rooker: contenedor de 16px sobre un fondo oscurecido.</p>
              <Button variant="accent" onClick={() => setModalOpen(false)}>Cerrar</Button>
            </div>
          </Modal>
        </Sample>

        <Sample
          job="avisos"
          title="Toast"
          code="toast(msg) · <ToastHost />"
          app="rk"
          note="La cápsula de acento confirma una acción y se retira sola. Se anuncia con aria-live polite, así que no interrumpe a un lector de pantalla."
        >
          <Button variant="neutral" onClick={() => toast("Tu trino se publicó en el nido.")}>
            Lanzar aviso
          </Button>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="rk-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead={
          <>
            El nido vacío <em>no</em> es un caso límite: Rooker no trae ni un trino inventado, así
            que la línea de tiempo empieza literalmente en cero y ésta es la primera pantalla que
            verá cualquiera. Por eso dice qué hacer, en vez de disculparse. El único indicador de
            progreso es el contador de caracteres.
          </>
        }
      >
        <Sample
          job="progreso"
          title="CharRing"
          code="<CharRing count={212} />"
          app="rk"
          note="Sólo cuenta con cifras cuando quedan menos de 20: antes de eso el arco basta y el número sería ruido. Pasado el límite se pone rojo y es lo que bloquea el botón."
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <CharRing count={chars} />
            <input
              type="range"
              min={0}
              max={300}
              value={chars}
              onChange={(e) => setChars(Number(e.target.value))}
              aria-label="Caracteres"
              className="w-56 min-w-0 max-w-full shrink accent-[rgb(var(--rk-accent))]"
            />
            <span className="font-mono text-[0.75rem] tabular-nums text-rk-fg-subtle">{chars}/280</span>
          </div>
        </Sample>

        <Sample job="vacio" title="EmptyState" code="<EmptyState icon title body action />" app="rk" padded={false}>
          <EmptyState
            title="El nido está vacío"
            body="Nadie ha trinado todavía. Sé el primero: cuenta una captura, reta a alguien o simplemente saluda."
            action={<Button variant="accent">Escribir el primer trino</Button>}
          />
        </Sample>

        <Sample
          title="Skeleton"
          code="<FeedSkeleton rows={2} /> · <Skeleton />"
          app="rk"
          padded={false}
          note="Con la forma de los trinos que sustituye, para que la maqueta no salte cuando llegan los de verdad."
        >
          <FeedSkeleton rows={2} />
        </Sample>

        <Sample title="Skeleton suelto" code="<Skeleton className='h-3 w-40' />" app="rk">
          <div className="space-y-2">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-64" />
            <Skeleton className="h-11 w-11 rounded-full" />
          </div>
        </Sample>
      </Section>

      <Section
        id="rk-identidad"
        kicker="Rooker"
        title="Identidad"
        lead={
          <>
            El primer diseño dibujaba los avatares como Pokémon dentro de un disco. Eso era ficción: un
            usuario de SmartRotom <em>es</em> una cuenta de Minecraft, y su skin ya es su cara en
            ChatApp y en el Pasaporte. Así que la cara es la cabeza real y el Pokémon pasa a ser lo
            que siempre debió ser — el <strong>compañero</strong> que tiñe el anillo y el banner.
            Identidad debajo, personalidad alrededor.
          </>
        }
      >
        <Sample title="Avatar" code="<Avatar user={author} size={46} />" app="rk">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar user={RK_DEMO_AUTHOR} size={80} />
            <Avatar user={RK_DEMO_AUTHOR} size={46} />
            <Avatar user={RK_DEMO_AUTHOR} size={40} />
            <Avatar user={RK_DEMO_AUTHOR} size={30} ring={false} />
          </div>
        </Sample>

        <Sample
          title="La línea del autor"
          code="<AuthorLine author={…} createdAt={…} />"
          app="rk"
          note="El nombre encoge 1px en compacto y la fila se envuelve en lugar de truncar: un nombre de Minecraft puede tener 16 caracteres y un handle 32, y cortar el handle es peor que una segunda línea."
        >
          <div className="space-y-2">
            <AuthorLine author={RK_DEMO_AUTHOR} createdAt={new Date(Date.now() - 7.2e6).toISOString()} />
            <AuthorLine
              author={{ ...RK_DEMO_AUTHOR, isVerified: true }}
              createdAt={new Date(Date.now() - 7.2e6).toISOString()}
              compact
            />
          </div>
        </Sample>

        <Sample
          title="Marca y verificación"
          code="<RookerMark /> · <Verified />"
          app="rk"
          note="Verified está construido pero nunca se pinta: rotom_users no tiene columna de rol y el join con boffmedia_user_roles no está cableado, así que la API fija isVerified en false. Es un [deferred] honesto — encenderlo es un cambio de servidor, no de diseño."
        >
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-rk-accent-ink">
              <RookerMark size={32} />
            </span>
            <Verified size={20} />
          </div>
        </Sample>
      </Section>

      <Section
        id="rk-cabeceras"
        kicker="Rooker"
        title="Cabeceras"
        lead={
          <>
            La cabecera se pega arriba y desenfoca la línea de tiempo que corre por debajo — por eso{" "}
            <code>bg-rk-nav</code> es un color translúcido ya compuesto y no un token con canal
            alfa: un <code>/85</code> sobre el triplete desenfocaría la capa equivocada.
          </>
        }
      >
        <Sample title="SubHeader" code="<SubHeader title back right />" app="rk" padded={false}>
          <SubHeader title="Trino" back />
        </Sample>

        <Sample title="SectionTitle" code="<SectionTitle icon title action />" app="rk">
          <SectionTitle icon="trending" title="Tendencias" />
        </Sample>
      </Section>
    </>
  )
}
