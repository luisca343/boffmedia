"use client"

import * as React from "react"
import { Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { InventarioView, initialInventarioState, startInventario, type InventarioState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/inventario/InventarioView"
import { SignElevation } from "@/app/smartrotom/gobierno/_components/administracion/viaria/carteles/SignElevation"
import { CartelesView, startCarteles, type CartelesState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/carteles/CartelesView"
import { RotondasView, startRotondas, type RotondasState } from "@/app/smartrotom/gobierno/_components/administracion/viaria/rotondas/RotondasView"
import { RoundaboutDiagram } from "@/app/smartrotom/gobierno/_components/administracion/viaria/rotondas/RoundaboutDiagram"
import { arrangeArms } from "@/app/smartrotom/gobierno/_utils/viaria/roundabout"
import { brokenSignRefs } from "@/app/smartrotom/gobierno/_utils/viaria/signs"
import { assetsOnSegment } from "@/app/smartrotom/gobierno/_utils/viaria/assets"
import { FIT } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import { Section, Sample } from "../showcase-shared"
import { GB_DEMO } from "./gb-demo"
import { useGbViaria } from "./gb-viaria-hook"
import { GbFullFrame } from "./GbFullFrame"

/**
 * Gobierno › Señalización: the inventory of items, one sign in its one- and four-row forms, a lost link between an
 * item and a sign, the roundabout diagram, and a closed arm. The two full views are the page itself.
 */
export function GbSenalizacionChapter() {
  return (
    <>
      <Section id="gb-sen-inventario" kicker="Gobierno" title="Inventario por tramo" lead={<>Cada elemento aparece en su lugar del plano y en la lista del tramo. Varios elementos en un mismo punto se listan todos, no se tapan.</>}>
        <Sample title="Inventario con un tramo elegido" code="<InventarioView />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 520 }}>
            <InventarioSpecimen />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sen-cartel-1" kicker="Gobierno" title="Cartel de una fila" lead={<>Un destino con su distancia y su dirección. El alzado es el mismo cartel que sale en la imagen compartida.</>}>
        <Sample title="Cartel · 1 fila" code="<SignElevation rows=1 />" app="gb" canvas padded={false}>
          <SignElevation name="Salida 3" roadCode="A1" idPrefix="gb-sen-1" rows={[{ destination: "Puerto Norte", distance: 240, direction: "straight" }]} />
        </Sample>
      </Section>

      <Section id="gb-sen-cartel-4" kicker="Gobierno" title="Cartel de cuatro filas" lead={<>El máximo admitido: cuatro filas útiles, cada una con su dirección. Más de cuatro no se pueden guardar.</>}>
        <Sample title="Cartel · 4 filas" code="<SignElevation rows=4 />" app="gb" canvas padded={false}>
          <SignElevation
            name="Cruce central"
            roadCode="N2"
            idPrefix="gb-sen-4"
            rows={[
              { destination: "Centro", distance: 120, direction: "straight" },
              { destination: "Puerto Sur", distance: 480, direction: "left" },
              { destination: "Aeropuerto", distance: 900, direction: "right" },
              { destination: "Salida 7", distance: 1200, direction: "exit" },
            ]}
          />
        </Sample>
      </Section>

      <Section id="gb-sen-vinculo" kicker="Gobierno" title="Vínculo perdido" lead={<>Si un cartel se retira y un elemento de inventario lo usaba, el elemento queda con una referencia rota y se avisa antes de retirarlo.</>}>
        <Sample title="Referencia rota" code="brokenSignRefs(net) → <Why />" app="gb" canvas col>
          <BrokenLinkSpecimen />
        </Sample>
      </Section>

      <Section id="gb-sen-rotonda" kicker="Gobierno" title="Diagrama de rotonda" lead={<>Los brazos se colocan según su rumbo real. El brazo de entrada es azul; las salidas se cuentan en el orden de circulación, también las cerradas.</>}>
        <Sample title="Rotonda con cuatro brazos" code="<RoundaboutDiagram arms=… />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 420 }}>
            <RoundaboutSpecimen />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sen-brazo" kicker="Gobierno" title="Brazo cerrado" lead={<>Restringir un brazo pide un motivo y avisa si deja un extremo sin salida. Permitirlo de nuevo solo levanta la causa propia.</>}>
        <Sample title="Brazo restringido" code="<RotondasView />" app="gb" canvas padded={false}>
          <div className="w-full" style={{ height: 520 }}>
            <RotondasSpecimen />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sen-vista-inventario" kicker="Gobierno" title="Vista completa · Inventario" lead={<>El inventario a 1480 px dentro de la pantalla de la red viaria.</>}>
        <Sample title="Inventario · 1480 px" code="<InventarioView /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <FullInventario />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sen-vista-carteles" kicker="Gobierno" title="Vista completa · Carteles" lead={<>El archivo de carteles, el alzado y el editor a 1480 px.</>}>
        <Sample title="Carteles · 1480 px" code="<CartelesView /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <FullCarteles />
          </div>
        </Sample>
      </Section>

      <Section id="gb-sen-vista-rotondas" kicker="Gobierno" title="Vista completa · Rotondas" lead={<>Las rotondas a 1480 px, con el brazo elegido en la ficha lateral.</>}>
        <Sample title="Rotondas · 1480 px" code="<RotondasView /> · vista completa" app="gb" canvas padded={false}>
          <div className="overflow-x-auto">
            <FullRotondas />
          </div>
        </Sample>
      </Section>
    </>
  )
}

const SEED = GB_DEMO.network
const FIRST_ASSET_SEG = SEED.assets[0]?.segmentId ?? SEED.segments[0]?.id ?? ""
const RING = SEED.roundabouts[0]

function InventarioSpecimen() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<InventarioState>({ ...initialInventarioState, segmentId: FIRST_ASSET_SEG })
  return (
    <InventarioView
      net={demo.net}
      state={state}
      onChange={setState}
      idPrefix="gb-sen-inv"
      onChangeState={(id, s) => demo.changeAssetState(id, s)}
      onWithdraw={(id) => demo.changeAssetState(id, "removed")}
      onOpenPart={() => undefined}
      onOpenSign={() => undefined}
    />
  )
}

function BrokenLinkSpecimen() {
  const demo = useGbViaria()
  const broken = brokenSignRefs(demo.net)
  const linkedAsset = demo.net.assets.find((a) => a.signId)
  const seg = linkedAsset ? assetsOnSegment(demo.net, linkedAsset.segmentId).length : 0
  return (
    <div className="flex w-full flex-col gap-3">
      <p className="mut" style={{ margin: 0 }}>
        {linkedAsset ? `${linkedAsset.id} · ${seg}` : ""}
      </p>
      {broken.length > 0 ? <Why icon="warn">{`${broken.length} referencia rota`}</Why> : <p className="mut" style={{ margin: 0 }}>Ningún elemento apunta a un cartel retirado.</p>}
    </div>
  )
}

function RoundaboutSpecimen() {
  if (!RING) return <p className="mut">Sin rotondas en la muestra.</p>
  const arms = arrangeArms(SEED, RING.id, RING.arms[0]?.segmentId ?? null) ?? []
  return (
    <RoundaboutDiagram
      arms={arms}
      selectedSegmentId={arms[0]?.segmentId ?? null}
      onSelect={() => undefined}
      labelFor={(arm) => ({ title: arm.entry ? "Entrada" : `Salida ${arm.exit ?? ""}`, sub: arm.status })}
      centre="Rotonda"
      label="Diagrama de rotonda de muestra"
      idPrefix="gb-sen-rd"
    />
  )
}

function RotondasSpecimen() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<RotondasState>(() => startRotondas(demo.net))
  return <RotondasView net={demo.net} state={state} onChange={setState} idPrefix="gb-sen-rot" onSetArm={(r, a, open, reason) => demo.setArmOpen(r, a, open, reason)} onAnnounce={(r, a, n) => demo.setArmAnnounce(r, a, n)} />
}

function FullInventario() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<InventarioState>(() => startInventario(demo.net))
  return (
    <div className="w-[1480px]" style={{ height: 892 }}>
      <GbFullFrame active="Inventario" incidents={demo.net.issues.filter((i) => i.state !== "resolved").length}>
        <InventarioView net={demo.net} state={state} onChange={setState} idPrefix="gb-sen-full-inv" onChangeState={(id, s) => demo.changeAssetState(id, s)} onOpenPart={() => undefined} onOpenSign={() => undefined} />
      </GbFullFrame>
    </div>
  )
}

function FullCarteles() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<CartelesState>(() => startCarteles(demo.net))
  return (
    <div className="w-[1480px]" style={{ height: 892 }}>
      <GbFullFrame active="Carteles" incidents={demo.net.issues.filter((i) => i.state !== "resolved").length}>
        <CartelesView net={demo.net} state={state} onChange={setState} live={[]} idPrefix="gb-sen-full-car" onSave={(s) => demo.saveSign(s)} onWithdraw={(id) => demo.withdrawSign(id)} />
      </GbFullFrame>
    </div>
  )
}

function FullRotondas() {
  const demo = useGbViaria()
  const [state, setState] = React.useState<RotondasState>(() => startRotondas(demo.net))
  return (
    <div className="w-[1480px]" style={{ height: 892 }}>
      <GbFullFrame active="Rotondas" incidents={demo.net.issues.filter((i) => i.state !== "resolved").length}>
        <RotondasView net={demo.net} state={state} onChange={setState} idPrefix="gb-sen-full-rot" onSetArm={(r, a, open, reason) => demo.setArmOpen(r, a, open, reason)} onAnnounce={(r, a, n) => demo.setArmAnnounce(r, a, n)} onOpenMap={() => undefined} onOpenGps={() => undefined} />
      </GbFullFrame>
    </div>
  )
}
