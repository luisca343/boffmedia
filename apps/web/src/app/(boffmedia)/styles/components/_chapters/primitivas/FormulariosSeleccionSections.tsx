"use client"

import * as React from "react"
import { Sample, Section } from "../../showcase-shared"
import { Button, Checkbox, Disclosure, Field, IconButton, Input, OptionCard, OptionGroup, Progress, RadioGroup, SearchInput, Seg, Select, Slider, Textarea, Toggle } from "@boffmedia/ui"

export function FormulariosSeleccionSections({ rng, setRng }: { rng: number; setRng: React.Dispatch<React.SetStateAction<number>> }) {
  const [sq, setSq] = React.useState("")
  const [tglA, setTglA] = React.useState(true)
  const [tglB, setTglB] = React.useState(false)
  const [ck1, setCk1] = React.useState(true)
  const [rad, setRad] = React.useState("dobles")
  const [opt, setOpt] = React.useState("dobles")
  const [optM, setOptM] = React.useState<string[]>(["protect"])
  const [segV, setSegV] = React.useState("tabla")
  return (
    <>
      <Section
        id="formularios"
        kicker="Primitivas"
        title="Formularios"
        states={[
          { state: "interactive", children: <Input placeholder="Nombre" aria-label="Nombre" /> },
          { state: "disabled", children: <Input disabled placeholder="Nombre" aria-label="Nombre" /> },
          {
            state: "error",
            children: (
              <Field label="Código" error="Ya está en uso.">
                <Input defaultValue="ROT-2026" />
              </Field>
            ),
          },
        ]}
      >
        <Sample title="Campos" code="<Field> + <Input>" col>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label="Nombre de invocador" hint="Como aparece en el servidor.">
              <Input placeholder="AxelCraft" />
            </Field>
            <Field label="Juego">
              <Select
                value="vgc"
                onChange={() => {}}
                options={[
                  { value: "vgc", label: "Pokémon VGC" },
                  { value: "mc", label: "Minecraft" },
                  { value: "mh", label: "Monster Hunter Wilds" },
                ]}
              />
            </Field>
            <Field label="Código de equipo" error="Ese código ya está en uso.">
              <Input defaultValue="ROT-2026" />
            </Field>
            <Field label="Buscar">
              <SearchInput value={sq} onChange={setSq} placeholder="Buscar jugador, evento…" />
            </Field>
          </div>
        </Sample>
        <Sample
          title="Etiqueta dentro"
          code='labelPosition="inside"'
          col
          note={<>Solo en barras de filtros y de herramienta. Los formularios llevan la etiqueta arriba.</>}
        >
          <div className="grid w-full min-w-0 max-w-full gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-full min-w-[12rem] sm:w-auto">
                <Select
                  size="sm"
                  label="Formato"
                  labelPosition="inside"
                  value="vgc"
                  onChange={() => {}}
                  options={[
                    { value: "vgc", label: "VGC" },
                    { value: "ou", label: "Smogon OU" },
                    { value: "uu", label: "Smogon UU" },
                  ]}
                />
              </div>
              <div className="w-full min-w-[12rem] sm:w-auto">
                <Select
                  size="sm"
                  label="Orden"
                  labelPosition="inside"
                  value="uso"
                  onChange={() => {}}
                  options={[
                    { value: "uso", label: "Más usados" },
                    { value: "nombre", label: "Nombre" },
                  ]}
                />
              </div>
              <div className="w-full min-w-[12rem] sm:w-auto">
                <Field label="Jugador" labelPosition="inside" size="sm">
                  <Input size="sm" placeholder="AxelCraft" />
                </Field>
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-3">
              <div className="w-full min-w-[12rem] sm:w-auto">
                <Select
                  label="Juego"
                  labelPosition="inside"
                  value="vgc"
                  onChange={() => {}}
                  options={[
                    { value: "vgc", label: "Pokémon VGC" },
                    { value: "mc", label: "Minecraft" },
                  ]}
                />
              </div>
              <div className="w-full min-w-[14rem] sm:w-auto">
                <Field label="Código" labelPosition="inside" error="Ese código ya está en uso.">
                  <Input defaultValue="ROT-2026" />
                </Field>
              </div>
              <div className="w-full min-w-[12rem] sm:w-auto">
                <Select
                  disabled
                  label="Región"
                  labelPosition="inside"
                  value="eu"
                  onChange={() => {}}
                  options={[{ value: "eu", label: "Europa" }]}
                />
              </div>
            </div>
          </div>
        </Sample>
        <Sample title="Escala compacta" code="<Input size=&quot;sm&quot;> · <Select size=&quot;sm&quot;>" col note={<>El chasis de 32 px que ya usan <code>Button</code> e <code>IconButton</code> en <code>sm</code>: en una barra de herramientas, un campo, un selector y un botón quedan en una sola línea. Antes esto se conseguía sobrescribiendo <code>h-8 py-0…</code> en cada sitio.</>}>
          <div className="flex flex-wrap items-center gap-1.5">
            <Input size="sm" placeholder="Invitado sin cuenta…" className="w-44" aria-label="Nombre" />
            <Input size="sm" placeholder="#" className="w-14 text-center font-mono" aria-label="Seed" />
            <Select size="sm" value="es" onChange={() => {}} options={[{ value: "es", label: "ES" }, { value: "fr", label: "FR" }]} label="País" labelPosition="inside" />
            <Button voice="quiet" size="sm" icon="plus">Añadir</Button>
            <IconButton voice="quiet" size="sm" variant="ghost" name="x" aria-label="Quitar" />
          </div>
        </Sample>
        <Sample title="Área de texto" code="<Field> + <Textarea>" col note={<>Entrada multilínea con el mismo chasis; crece en vertical con <code>resize</code>.</>}>
          <div className="w-full max-w-[27.5rem]">
            <Field label="Notas del equipo" hint="Visible solo para ti.">
              <Textarea rows={3} placeholder="Anota leads, coberturas, ideas de EV…" />
            </Field>
          </div>
        </Sample>
        <Sample title="Matriz de estados" code="Input / Select / Textarea — todos los estados" col note={<>Los chasis nativos textuales pintan su trazo inferior como capa de fondo (limitación del navegador: los elementos reemplazados no tienen <code>::after</code>). Si necesitas un <code>background-image</code> personalizado (p.ej. degradado, patrón), úsalo a través de <code>--ctl-bg</code> / <code>--ctl-bg-size</code> / <code>--ctl-bg-pos</code> en lugar de <code>background-image</code> directo; un <code>background-image</code> directo sustituye la capa del trazo y el corte queda sin borde.</>}>
          <div className="w-full space-y-6">
            <div className="grid gap-4">
              <div className="text-12 font-mono font-semibold uppercase tracking-caps text-txt-dim mb-2">Input</div>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Defecto (vacío)</span>
                  <Input placeholder="Placeholder…" />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Con valor</span>
                  <Input defaultValue="Incineroar" />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Solo placeholder</span>
                  <Input placeholder="Buscar juego…" />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Deshabilitado</span>
                  <Input disabled placeholder="No disponible…" />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Compacto (sm)</span>
                  <Input size="sm" placeholder="Seed…" />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Dentro de Field + hint</span>
                  <Field label="Código" hint="Por ejemplo: ROT-2026">
                    <Input placeholder="Código…" />
                  </Field>
                </div>
                <div className="sm:col-span-2 lg:col-span-1">
                  <span className="text-11 text-txt-muted block mb-2">Field + error</span>
                  <Field label="Email" error="Ese email ya existe.">
                    <Input defaultValue="user@" placeholder="tu@email…" />
                  </Field>
                </div>
              </div>
            </div>
            <div className="grid gap-4">
              <div className="text-12 font-mono font-semibold uppercase tracking-caps text-txt-dim mb-2">Select</div>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Defecto</span>
                  <Select value="vgc" onChange={() => {}} aria-label="Juego" options={[{ value: "vgc", label: "Pokémon VGC" }, { value: "mc", label: "Minecraft" }]} />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Deshabilitado</span>
                  <Select disabled value="vgc" onChange={() => {}} aria-label="Juego" options={[{ value: "vgc", label: "Pokémon VGC" }]} />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Compacto (sm)</span>
                  <Select size="sm" value="es" onChange={() => {}} aria-label="País" options={[{ value: "es", label: "ES" }, { value: "fr", label: "FR" }]} />
                </div>
                <div className="sm:col-span-2 lg:col-span-1">
                  <span className="text-11 text-txt-muted block mb-2">Field + error</span>
                  <Select label="Regulación" error="Selecciona una regulación válida." value="" onChange={() => {}} options={[{ value: "h", label: "H" }, { value: "g", label: "G" }]} />
                </div>
              </div>
            </div>
            <div className="grid gap-4">
              <div className="text-12 font-mono font-semibold uppercase tracking-caps text-txt-dim mb-2">Textarea</div>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Defecto</span>
                  <Textarea rows={2} placeholder="Escribe una nota…" />
                </div>
                <div>
                  <span className="text-11 text-txt-muted block mb-2">Deshabilitado</span>
                  <Textarea disabled rows={2} placeholder="No editable…" />
                </div>
              </div>
            </div>
          </div>
        </Sample>
        <Sample title="Interruptores" code="<Toggle>">
          <Toggle checked={tglA} onChange={setTglA} label="Notificaciones" />
          <Toggle checked={tglB} onChange={setTglB} label="Modo retransmisión" />
        </Sample>
        <Sample title="Búsqueda" code="<SearchInput value onChange size>" col note={<>Chasis con botón de limpiar cuando hay texto; variante <code>sm</code> para barras densas.</>}>
          <div className="grid gap-3 w-full max-w-[25rem]">
            <SearchInput value={sq} onChange={setSq} placeholder="Buscar jugador, evento…" />
            <SearchInput value={sq} onChange={setSq} size="sm" placeholder="Variante sm" />
          </div>
        </Sample>
        <Sample
          title="Desplegable"
          code="<Disclosure title icon description badge>"
          col
          note={<>Contenedor plegable para ajustes avanzados y ayuda contextual; oculta el detalle hasta que se necesita. Admite <code>icon</code>, <code>description</code> y <code>badge</code>.</>}
        >
          <div className="grid gap-3 w-full max-w-[27.5rem]">
            <Disclosure title="Ajustes avanzados" icon="sliders" description="EVs, IVs y naturaleza" badge="Opcional">
              <div className="grid gap-3 pt-3">
                <Field label="Naturaleza">
                  <Select
                    value="adamant"
                    onChange={() => {}}
                    options={[
                      { value: "adamant", label: "Firme (+Atq / −AtqEsp)" },
                      { value: "jolly", label: "Alegre (+Vel / −AtqEsp)" },
                      { value: "modest", label: "Modesta (+AtqEsp / −Atq)" },
                    ]}
                  />
                </Field>
                <Checkbox defaultChecked label="Sincronizar IVs perfectos" />
              </div>
            </Disclosure>
            <Disclosure title="Cómo se calcula" icon="info">
              <p className="pt-3 text-txt-muted text-13 leading-[1.6]">
                El rango sale de aplicar la fórmula de daño con los modificadores activos: naturaleza, objeto, campo y clima.
              </p>
            </Disclosure>
          </div>
        </Sample>
      </Section>

      <Section
        id="seleccion"
        kicker="Primitivas"
        title="Selección y rango"
        states={[
          { state: "interactive", children: <Checkbox label="Opción" /> },
          { state: "checked", children: <Checkbox defaultChecked label="Opción" /> },
          { state: "disabled", children: <Checkbox disabled label="Opción" /> },
        ]}
        lead={<>Checkbox para selección múltiple, Radio para elección exclusiva con descripción y Slider para rango. Los completan <code>Toggle</code> (encendido inmediato) y <code>OptionGroup</code> (tarjetas con icono). Marcadores del sistema: cuadro con corte y diamante.</>}
      >
        <Sample title="Checkbox" code="<Checkbox checked onChange label>" col>
          <div className="grid gap-3">
            <Checkbox checked={ck1} onChange={setCk1} label="Recibir novedades por correo" />
            <Checkbox defaultChecked label="Mostrar mi actividad a la comunidad" />
            <Checkbox disabled label="Opción no disponible" />
          </div>
        </Sample>
        <Sample
          title="Radio"
          code="<RadioGroup value onChange options>"
          col
          note={
            <>
              Filas sin caja: sólo la opción elegida se pinta, con barra de acento y tinte. Sigue el patrón ARIA de radiogroup — las flechas
              mueven la selección y el grupo entero ocupa <em>una</em> parada de tabulación, así que <code>Tab</code> entra y sale en vez de
              recorrer opción por opción.
            </>
          }
        >
          <div className="w-full max-w-[27.5rem]">
            <RadioGroup
              value={rad}
              onChange={setRad}
              aria-label="Formato de combate"
              options={[
                { value: "singles", label: "Singles", description: "Combate 1v1 clásico." },
                { value: "dobles", label: "Dobles / VGC", description: "El formato oficial por equipos." },
                { value: "draft", label: "Draft", description: "Selección por turnos." },
              ]}
            />
          </div>
        </Sample>
        <Sample title="Slider" code="<Slider value min max unit onChange>" col note={<>El valor va en mono naranja; aquí alimenta al <code>Progress</code> de abajo.</>}>
          <div className="grid gap-[1.125rem] w-full max-w-[27.5rem]">
            <Slider label="Volumen de la señal" value={rng} onChange={setRng} unit="%" />
            <Progress value={rng} />
          </div>
        </Sample>
        <Sample
          title="Segmentado con opción desactivada"
          code="<Seg options={[{ disabled, title }]}>"
          note={<>Una opción con <code>disabled</code> se atenúa, se salta con Tab y nunca llama a <code>onChange</code>; <code>title</code> añade un texto de ayuda al pasar el cursor (la etiqueta sigue siendo el nombre accesible).</>}
        >
          <Seg
            value={segV}
            onChange={setSegV}
            aria-label="Vista"
            options={[
              { value: "tabla", label: "Tabla", title: "Datos en filas" },
              { value: "mapa", label: "Mapa", disabled: true, title: "Todavía no disponible" },
              { value: "grafico", label: "Gráfico" },
            ]}
          />
        </Sample>
      </Section>

      <Section
        id="optioncard"
        kicker="Primitivas"
        title="Tarjeta de opción"
        lead={<><code>OptionCard</code> es una opción con icono y descripción; <code>OptionGroup</code> reúne varias con las flechas y la parada única de tabulación del <code>RadioGroup</code>. Con <code>selected</code> gana la barra de 4px y el check.</>}
        states={[
          { state: "interactive", children: <OptionCard icon="sword" label="Singles" description="1v1" /> },
          { state: "selected", children: <OptionCard selected icon="sword" label="Singles" description="1v1" /> },
          { state: "disabled", children: <OptionCard disabled icon="sword" label="Singles" description="1v1" /> },
        ]}
      >
        <Sample title="Tarjeta suelta" code="<OptionCard icon label description selected disabled>" note={<>Cuatro estados de una misma tarjeta: reposo, seleccionada, desactivada y sin descripción.</>}>
          <div role="radiogroup" aria-label="Formato de ejemplo" className="grid w-full max-w-[32.5rem] grid-cols-1 gap-3 sm:grid-cols-2">
            <OptionCard icon="users" label="Dobles" description="VGC" />
            <OptionCard selected icon="users" label="Dobles" description="VGC" />
            <OptionCard disabled icon="list" label="Draft" description="Por turnos" />
            <OptionCard icon="shield" label="Protect" />
          </div>
        </Sample>
        <Sample
          title="Grupo de tarjetas"
          code="<OptionGroup options value onChange columns multi>"
          col
          note={
            <>
              Tarjetas con icono para elección exclusiva o <code>multi</code>; alternativa expresiva al <code>RadioGroup</code>.{" "}
              <code>columns</code> es el <em>máximo</em> a pantalla ancha, no una rejilla fija: por debajo baja a dos columnas sola, para que un
              grupo de cuatro no acabe en cuatro tarjetas estrujadas en el móvil. En modo exclusivo hereda las flechas y la parada única de
              tabulación del <code>RadioGroup</code>; con <code>multi</code> cada tarjeta es una casilla y mantiene su propio tabulador.
            </>
          }
        >
          <div className="grid gap-4 w-full max-w-[32.5rem]">
            <OptionGroup
              value={opt}
              onChange={(v) => setOpt(v as string)}
              columns={3}
              aria-label="Formato de combate"
              options={[
                { value: "singles", icon: "sword", label: "Singles", description: "1v1" },
                { value: "dobles", icon: "users", label: "Dobles", description: "VGC" },
                { value: "draft", icon: "list", label: "Draft", description: "Por turnos" },
              ]}
            />
            <OptionGroup
              multi
              value={optM}
              onChange={(v) => setOptM(v as string[])}
              columns={2}
              aria-label="Coberturas del equipo"
              options={[
                { value: "protect", icon: "shield", label: "Protect", description: "Prioridad +4" },
                { value: "fake", icon: "zap", label: "Fake Out", description: "Amedrenta" },
              ]}
            />
          </div>
        </Sample>
      </Section>
    </>
  )
}
