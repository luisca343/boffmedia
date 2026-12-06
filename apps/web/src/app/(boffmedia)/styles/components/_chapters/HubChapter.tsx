"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { DEMO_TOOLS } from "../showcase-data"
import { DISPLAY, DISPLAY_EM, HEAD4, Sample, Section } from "../showcase-shared"
import { Button, Empty, Icon, Panel, Seg, ToolGroup, ToolGroupHead, ToolIcon, type ToolGroupData } from "@boffmedia/ui"
import { ExtLinks, FeaturedTool, GameBanner, GameCover, GameLogo, ToolCard, ToolGrid, ToolShell, ToolSubsection, TxSection, VideoHero, buildCategory } from "@/components/boffmedia/ui/tools"
import { useTranslations } from "next-intl"

const DEMO_GROUP: ToolGroupData = {
  key: "pokemon",
  name: "Pokémon",
  tagline: "Herramientas competitivas de VGC.",
  hueColor: "hsl(18 90% 55%)",
  logoLabel: "VGC",
  tools: DEMO_TOOLS.slice(0, 3),
}

const DEMO_COVER = { name: "Pokémon", tagline: "Herramientas competitivas de VGC: cálculo, meta, tracker y más.", slug: "pokemon", hueColor: "hsl(18 90% 55%)", logoLabel: "VGC", toolCount: 6 }

const DEMO_EXT = [{ title: "Pikalytics", desc: "Uso y sets del meta competitivo.", href: "https://www.pikalytics.com" }]

export function HubChapter() {
  const t = useTranslations()
  const [cardVariant, setCardVariant] = React.useState("senal")
  const pokeCat = React.useMemo(() => buildCategory("pokemon", t), [t])
  return (
    <>
            <Section id="panelsec" kicker="Hub de herramientas" title="Panel de sección" states={{ none: "compuesto", see: "botones" }} lead={<>Bloque de sección estandarizado (<code>TxSection</code>): titular con barra de acento, hilo discontinuo, contador en mono y ranura de acciones. Estructura cada página del hub.</>}>
              <Sample title="Con contador y acciones" code="<TxSection count actions>" col>
                <TxSection title="Todas las herramientas" count="10 tools" actions={<Button voice="quiet" size="sm" variant="ghost" iconRight="arrow">Ver todo</Button>}>
                  <ToolGrid tools={DEMO_TOOLS} />
                </TxSection>
              </Sample>
              <Sample title="Con pista" code="<TxSection description>" col>
                <TxSection title="Recursos externos" description={<><Icon name="external" size={12} />Salen del sitio</>}>
                  <p className="text-txt-muted text-14">Contenido de la sección…</p>
                </TxSection>
              </Sample>
            </Section>

            <Section id="subsecciones" kicker="Hub de herramientas" title="Subsecciones" states={{ none: "compuesto", see: "tarjetas" }} lead={<>Agrupación de herramientas dentro de un catálogo (<code>ToolSubsection</code>): marcador numérico, título jerarquizado, ritmo y contador. Mantiene el encabezado general separado de cada familia sin añadir barras intermedias.</>}>
              <Sample title="Catálogo agrupado" code="<ToolSubsection title tools count index>" col note="El ejemplo usa las categorías reales de Pokémon para que el patrón se mantenga alineado con el registro de juegos.">
                {pokeCat ? (
                  <div className="w-full space-y-12">
                    {pokeCat.toolSections.slice(0, 2).map((section, index) => (
                      <ToolSubsection
                        key={section.key}
                        id={`showcase-tool-section-${section.key}`}
                        title={section.title}
                        tools={section.tools}
                        index={index + 1}
                        count={t("toolsUi.hub.toolCount", { count: section.tools.length })}
                      />
                    ))}
                  </div>
                ) : (
                  <Empty title="Sin datos de categoría" />
                )}
              </Sample>
            </Section>

            <Section id="tarjetas" kicker="Hub de herramientas" title="Tarjeta de herramienta" statesSize="lg" states={[
                { state: "interactive", children: <ToolCard tool={DEMO_TOOLS[1]} variant="fila" /> },
                { state: "disabled", label: "Próxima", children: <ToolCard tool={DEMO_TOOLS[3]} variant="fila" /> },
              ]} lead={<>La pieza que puebla el hub y las páginas de juego. Un solo componente (<code>ToolCard</code>) con dos pieles seleccionables por <code>variant</code>: <strong>señal</strong> (rica, vertical, con categoría y flecha) y <strong>fila</strong> (compacta horizontal). El raíl superior y el icono se tiñen con el hue del juego. Estados: normal, popular y «pronto» (deshabilitada).</>}>
              <Sample title="Variante en vivo" code="<ToolCard variant> · <ToolGrid variant>" col note="La misma tarjeta, dos disposiciones. En el hub se elige por juego; la próxima herramienta (Bestiario) usará la piel «señal».">
                <div className="mb-[1.125rem]">
                  <Seg
                    value={cardVariant}
                    onChange={setCardVariant}
                    options={[
                      { value: "senal", label: "Señal" },
                      { value: "fila", label: "Fila" },
                    ]}
                  />
                </div>
                <ToolGrid tools={DEMO_TOOLS} variant={cardVariant as "senal" | "fila"} />
              </Sample>
              <Sample title="Piel señal y piel fila" code={`variant="senal" · "fila"`} col>
                <div className="grid w-full gap-4 sm:grid-cols-2">
                  <ToolCard tool={DEMO_TOOLS[0]} variant="senal" />
                  <ToolCard tool={DEMO_TOOLS[3]} variant="senal" />
                </div>
                <div className="grid w-full gap-2">
                  <ToolCard tool={DEMO_TOOLS[1]} variant="fila" />
                  <ToolCard tool={DEMO_TOOLS[2]} variant="fila" />
                </div>
              </Sample>
            </Section>

            <Section id="toolgroup" kicker="Hub de herramientas" title="Grupo de herramientas" statesSize="lg" states={[
                { state: "interactive", children: <ToolGroup group={{ ...DEMO_GROUP, tools: DEMO_GROUP.tools.slice(0, 1) }} variant="fila" thread={false} onSelect={() => {}} /> },
              ]} lead={<>El bloque de un juego (<code>ToolGroup</code>): cabecera con sello, nombre y lema (<code>ToolGroupHead</code>) sobre su rejilla de tarjetas. Si la cabecera termina en un botón, se apaga el hilo discontinuo con <code>thread=&#123;false&#125;</code>.</>}>
              <Sample title="Grupo con conteo" code="<ToolGroup group count>" col note="Con el hilo discontinuo, que une el título con el contador.">
                <div className="w-full">
                  <ToolGroup group={DEMO_GROUP} variant="fila" count="3 tools" />
                </div>
              </Sample>
              <Sample title="Cabecera con acción" code="<ToolGroupHead actions thread={false}>" col note="Un botón al final de la cabecera: sin hilo, y en voz baja porque es una barra de herramientas.">
                <div className="w-full">
                  <ToolGroupHead
                    name={DEMO_GROUP.name}
                    tagline={DEMO_GROUP.tagline}
                    hueColor={DEMO_GROUP.hueColor}
                    logoLabel={DEMO_GROUP.logoLabel}
                    thread={false}
                    actions={<Button voice="quiet" size="sm" variant="ghost" iconRight="arrow">Ver juego</Button>}
                  />
                </div>
              </Sample>
              <Sample title="Icono de herramienta" code="<ToolIcon name size>">
                <ToolIcon name="target" size={18} />
                <ToolIcon name="trophy" size={24} />
                <ToolIcon name="gamepad" size={32} />
              </Sample>
            </Section>

            <Section id="portadas" kicker="Hub de herramientas" statesSize="lg" states={[
                { state: "interactive", children: <GameCover game={DEMO_COVER} mini /> },
              ]} title="Portada de juego" lead={<>La entrada a cada juego en el hub (<code>GameCover</code>): arte de fondo (un <code>image-slot</code>, aquí con placeholder tinteado), sello del juego, contador de herramientas, título, lema y CTA. Variante <code>mini</code> para el layout mixto. El sello del juego (<code>GameLogo</code>) es el átomo reutilizable en su tono.</>}>
              <Sample title="Portadas" code="<GameCover game mini>" col note="Comparten el hue del juego; la variante mini es la tira ancha sin lema.">
                <div className="grid w-full max-w-[35rem] gap-[1.125rem]">
                  <GameCover game={{ name: "Pokémon", tagline: "Herramientas competitivas de VGC: cálculo, meta, tracker y más.", slug: "pokemon", hueColor: "hsl(18 90% 55%)", logoLabel: "VGC", toolCount: 6 }} />
                  <GameCover game={{ name: "Monster Hunter", tagline: "Bestiario, armería y planificador para MH Wilds.", slug: "mhwilds", hueColor: "hsl(150 55% 52%)", logoLabel: "MH", toolCount: 5 }} mini />
                </div>
              </Sample>
              <Sample title="Sello del juego" code="<GameLogo hueColor size>">
                <GameLogo label="VGC" hueColor="hsl(18 90% 55%)" size="sm" />
                <GameLogo label="MH" hueColor="hsl(150 55% 52%)" />
                <GameLogo label="MC" hueColor="hsl(140 45% 55%)" size="lg" />
                <GameLogo label="OT" hueColor="hsl(265 60% 66%)" size="lg" />
              </Sample>
            </Section>

            <Section id="banner" kicker="Hub de herramientas" states={{ none: "solo-lectura" }} title="Banner de juego" lead={<>Cabecera de la página de categoría (<code>GameBanner</code>): prefijo + destacado en la voz de la señal, subtítulo y arte de fondo. Datos reales vía <code>buildCategory</code>.</>}>
              <Sample title="Banner de categoría" code="<GameBanner cat>" col note="Se compone dentro de CategoryLanding en /pokemon /minecraft /mhwilds /otros.">
                {pokeCat ? <div className="w-full">{<GameBanner cat={pokeCat} titleAs="h3" />}</div> : <Empty title="Sin datos de categoría" />}
              </Sample>
            </Section>

            <Section id="destacada" kicker="Hub de herramientas" states={{ none: "compuesto", see: "botones" }} title="Destacada" lead={<>Hero con arte, descripción y CTA (<code>FeaturedTool</code>). Es la primera herramienta <code>featured</code> del juego.</>}>
              <Sample title="Herramienta destacada" code="<FeaturedTool cat>" col>
                {pokeCat?.featuredTool ? <div className="w-full">{<FeaturedTool cat={pokeCat} />}</div> : <Empty title="Sin herramienta destacada" />}
              </Sample>
            </Section>

            <Section id="herovideo" kicker="Hub de herramientas" states={{ none: "solo-lectura" }} title="Hero con vídeo" lead={<>Hero del hub (<code>VideoHero</code>): vídeo de fondo en bucle, líneas de retransmisión y velo. Con <code>motion-reduce</code> cae a póster/superficie.</>}>
              <Sample title="Hero con vídeo" code="<VideoHero>" col>
                <div className="w-full">
                  <VideoHero>
                    <div className="px-8 py-16">
                      <h3 className={cn(DISPLAY, DISPLAY_EM, "text-[clamp(1.75rem,5vw,3rem)]")}>Elige tu <em>señal</em></h3>
                    </div>
                  </VideoHero>
                </div>
              </Sample>
            </Section>

            <Section id="sidenav" kicker="Hub de herramientas" title="Sidebar colapsable" states={{ none: "compuesto", see: "navegacion" }} lead={<>El shell de herramientas (<code>ToolShell</code>): carril lateral colapsable y fijable (72px↔264px), cabecera con conmutador de juego y cajón móvil. Se monta en los layouts por juego.</>}>
              <Sample title="Shell en vivo" code="<ToolShell slug='pokemon'>" col note="Vista previa recortada y redimensionable; en la app ocupa toda la altura bajo la barra. Pasa el ratón por el carril para expandirlo.">
                <div className="w-full h-[32.5rem] resize-y overflow-auto border border-solid border-line">
                  <ToolShell slug="pokemon">
                    <div className="p-6">
                      <h3 className={cn(HEAD4, "text-22")}>Página de herramienta</h3>
                      <p className="text-txt-muted mt-2 text-14">El contenido de cada herramienta va aquí, con el carril a la izquierda.</p>
                    </div>
                  </ToolShell>
                </div>
              </Sample>
            </Section>

            <Section id="externos" kicker="Hub de herramientas" title="Enlaces externos" statesSize="md" states={[
                { state: "interactive", children: <ExtLinks items={DEMO_EXT} /> },
              ]} lead={<>Recursos que salen del sitio (<code>ExtLinks</code>): tarjetas con título, descripción e icono de enlace externo. Datos reales de la categoría.</>}>
              <Sample title="Enlaces externos" code="<ExtLinks items>" col>
                {pokeCat && pokeCat.ext.length > 0 ? <div className="w-full">{<ExtLinks items={pokeCat.ext} />}</div> : <Empty title="Sin enlaces externos" />}
              </Sample>
            </Section>
    </>
  )
}
