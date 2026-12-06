"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Sample, Section } from "../../showcase-shared"
import { DEMO_NOTIFS } from "../../showcase-data"
import { Button, Crumbs, Pagination, Seg, Stepper, Tabs } from "@boffmedia/ui"
import { AccountMenu } from "@/components/boffmedia/ui/navigation/AccountNav"
import { LangSwitcher } from "@/components/boffmedia/ui/navigation/LangSwitcher"
import { NavDropdown } from "@/components/boffmedia/ui/navigation/NavDropdown"
import { NotifMenu } from "@/components/boffmedia/ui/navigation/NotifMenu"
import { buildComunidadSections, buildToolsSections } from "@/components/boffmedia/ui/navigation/nav-data"

export function NavegacionSections() {
  const t = useTranslations()
  const toolsSections = React.useMemo(() => buildToolsSections(t), [t])
  const comunidadSections = React.useMemo(() => buildComunidadSections(t), [t])
  const [tab, setTab] = React.useState("uso")
  const [seg, setSeg] = React.useState("dia")
  const [pg, setPg] = React.useState(4)
  return (
    <>
      <Section
        id="navegacion"
        kicker="Primitivas"
        title="Navegación"
        statesSize="md"
        states={[
          {
            state: "interactive",
            children: (
              <Seg
                value="dia"
                onChange={() => {}}
                aria-label="Periodo"
                options={[
                  { value: "dia", label: "Día" },
                  { value: "mes", label: "Mes" },
                ]}
              />
            ),
          },
          {
            state: "disabled",
            children: (
              <Seg
                value="dia"
                onChange={() => {}}
                aria-label="Periodo"
                options={[
                  { value: "dia", label: "Día" },
                  { value: "mes", label: "Mes", disabled: true },
                ]}
              />
            ),
          },
        ]}
      >
        <Sample title="Pestañas" code="<Tabs>" col>
          <div className="min-w-0 max-w-full overflow-x-auto">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "uso", label: "Uso", count: 128 },
              { value: "leads", label: "Leads", count: 64 },
              { value: "cores", label: "Parejas", count: 32 },
            ]}
          />
          </div>
        </Sample>
        <Sample title="Pasos" code="<Stepper steps current rail muted>" col note={<>En línea para una nota de progreso; con <code>rail</code> se estira a lo ancho y colorea el tramo recorrido: la espina de una página con ciclo de vida. <code>muted</code> apaga todo cuando el proceso se cancela y la etiqueta de al lado dice por qué.</>}>
          <div className="grid w-full min-w-0 max-w-full grid-cols-1 gap-4">
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Stepper steps={["Datos", "Equipo", "Confirmar"]} current={1} />
            </div>
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Stepper rail steps={["Borrador", "Inscripción", "En juego", "Finalizado"]} current={1} />
            </div>
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Stepper rail muted steps={["Borrador", "Inscripción", "En juego", "Finalizado"]} current={1} />
            </div>
          </div>
        </Sample>
        <Sample title="Segmentado" code="<Seg>">
          <Seg value={seg} onChange={setSeg} options={[{ value: "dia", label: "Día" }, { value: "semana", label: "Semana" }, { value: "mes", label: "Mes" }]} />
        </Sample>
        <Sample title="Miga de pan" code="<Crumbs>">
          <div className="min-w-0 max-w-full overflow-x-auto">
            <Crumbs items={[{ label: "Herramientas", href: "#" }, { label: "Pokémon", href: "#" }, { label: "Calculadora de daño" }]} />
          </div>
        </Sample>
        <Sample title="Paginación" code="<Pagination current total onChange>" note={<>Trunca con elipsis alrededor de la actual; números en mono con cero a la izquierda.</>}>
          <div className="max-w-full overflow-x-auto">
            <Pagination current={pg} total={12} onChange={setPg} />
          </div>
        </Sample>
      </Section>

      <Section
        id="navdrop"
        kicker="Primitivas"
        title="Dropdown de nav"
        states={[
          { state: "interactive", children: <NavDropdown label="Herramientas" href="/herramientas" sections={toolsSections} /> },
          { state: "current", children: <NavDropdown current label="Herramientas" href="/herramientas" sections={toolsSections} /> },
        ]}
        lead={<>El menú del navbar (<code>NavDropdown</code>): abre al pasar el cursor y el clic en el disparador navega al hub. Formato partido — carril de juegos a la izquierda; al pasar el cursor la hoja muestra sus herramientas agrupadas por categoría, con cabecera que navega a su hub. Se alimenta del registro de navegación (<code>buildToolsSections</code> deriva del registro <code>data/games</code>): añadir un juego o herramienta ahí lo hace aparecer aquí, en el hub y en la barra lateral sin tocar el navbar.</>}
      >
        <Sample title="Herramientas — juego → categorías" code="<NavDropdown demoOpen sections>" col note={<>Cada cabecera de categoría navega a su hub; la fila de juego navega a su página. Fijado abierto para la demo — arriba en la barra abre al pasar el cursor.</>}>
          <div className="w-full overflow-x-auto">
            <NavDropdown demoOpen label="Herramientas" href="/herramientas" sections={toolsSections} />
          </div>
        </Sample>
        <Sample title="Comunidad — columnas" code='<NavDropdown layout="columns">' col note={<>Tres grupos cortos en un solo panel: sin carril, sin segundo hover. El pie lleva al hub de Comunidad.</>}>
          <div className="w-full overflow-x-auto">
            <NavDropdown demoOpen layout="columns" label="Comunidad" href="/community" sections={comunidadSections} />
          </div>
        </Sample>
      </Section>

      <Section
        id="navbar"
        kicker="Primitivas"
        title="Sesión e idioma"
        states={{ none: "compuesto", see: "menus" }}
        lead={<>Las piezas de la derecha del navbar, todas reutilizables: el conmutador de idioma (<code>LangSwitcher</code>), las notificaciones (<code>NotifMenu</code>) y los accesos de cuenta. Comparten el sistema de avisos <code>toast()</code>.</>}
      >
        <Sample title="Conmutador de idioma" code="<LangSwitcher>" note={<>Globo + segmentado ES/EN; el idioma activo se enciende en acento y persiste.</>}>
          <LangSwitcher />
        </Sample>
        <Sample title="Notificaciones" code="<NotifMenu>" note={<>Campana con contador de no leídas; el popover permite marcar leídas y limpiar, con estado vacío. Ábrela.</>}>
          <NotifMenu initialItems={DEMO_NOTIFS} />
        </Sample>
        <Sample title="Cuenta — con sesión" code="<AccountNav> · con sesión" note={<>Avatar + nombre → menú de cuenta (perfil, cerrar sesión). Ábrelo. En la barra real aparece cuando hay sesión iniciada.</>}>
          <AccountMenu user={{ name: "RotomChef", email: "rotomchef@boffmedia.gg", image: null }} />
        </Sample>
        <Sample title="Cuenta — sin sesión" code="<AccountNav> · sin sesión" note={<>Sin sesión, <code>AccountNav</code> muestra Entrar / Crear cuenta.</>}>
          <Button size="sm" variant="ghost" icon="user" href="/entrar">
            Entrar
          </Button>
          <Button size="sm" variant="pri" icon="plus" href="/entrar?mode=register">
            Crear cuenta
          </Button>
        </Sample>
      </Section>
    </>
  )
}
