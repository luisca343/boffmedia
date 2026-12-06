"use client"

import { DEMO_LEGAL } from "../showcase-data"
import { Sample, Section } from "../showcase-shared"
import { LegalDoc } from "@/components/boffmedia/ui/legal/LegalDoc"
import { DataControls } from "@/components/boffmedia/ui/legal/DataControls"

export function LegalChapter() {

  return (
    <>
            <Section id="doclegal" kicker="Legal" title="Documento legal" lead={<>Documento legal (<code>LegalDoc</code>) con scroll-spy y párrafos y listas. Alimenta <code>/privacidad</code>, <code>/terminos</code> y <code>/cookies</code>.</>}
              states={{ none: "compuesto", see: "navegacion" }}>
              <Sample title="Documento en vivo" code="<LegalDoc sections>" col note="Vista previa recortada; en la app ocupa la página completa con su propia rejilla e índice pegajoso.">
                <div className="w-full max-h-[32.5rem] overflow-auto border border-solid border-line [&_main]:!pt-8 [&_main]:!pb-8">
                  <LegalDoc titleAs="h2" title="Documento de ejemplo" lead="Demostración del componente con datos de ejemplo." updated="Actualizado hoy" sections={DEMO_LEGAL} />
                </div>
              </Sample>
            </Section>

            <Section id="doccontrols" kicker="Legal" title="Control de datos" lead={<><code>DataControls</code> es la tira operativa que acompaña al documento: exportar datos, cookies esenciales bloqueadas, e interruptores de analítica y comunicaciones, más el borrado de cuenta en tono de peligro.</>}
              states={{ none: "compuesto", see: "formularios" }}>
              <Sample title="Panel de control" code="<DataControls>" col>
                <div className="w-full">
                  <DataControls />
                </div>
              </Sample>
            </Section>
    </>
  )
}
