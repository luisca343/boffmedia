"use client"

import * as React from "react"
import type { ServiceFrame } from "@/services/mcef/mcefApi"
import type { Frame } from "@/app/smartrotom/trabajos/_components/model"
import { GpsView } from "@/app/smartrotom/gps/_components/GpsView"
import { DealerShop } from "@/app/smartrotom/movilidad/_components/DealerShop"
import { GetView } from "@/app/smartrotom/movilidad/_components/GetView"
import { MobilityFrame } from "@/app/smartrotom/movilidad/_components/MobilityFrame"
import { RecordsPage } from "@/app/smartrotom/movilidad/_components/RecordsPage"
import { RentShop } from "@/app/smartrotom/movilidad/_components/RentShop"
import { UsedShop } from "@/app/smartrotom/movilidad/_components/UsedShop"
import type { VehiclePanel } from "@/app/smartrotom/movilidad/_components/VehicleCard"
import { VehiclesView, type CardView } from "@/app/smartrotom/movilidad/_components/VehiclesView"
import { RENTAL_KEY } from "@/app/smartrotom/movilidad/_utils/fleetKeys"
import { startOf, type Place } from "@/app/smartrotom/movilidad/_utils/place"
import { Sample, Section } from "../showcase-shared"
import { GJ_CATALOG, GJ_FLEET, GJ_FRAME, GJ_GARAGE, GJ_JOB, GJ_PLAN, GJ_PLAYER, gjDesk } from "./gj-demo"
import { GP_SESSION } from "./gp-demo"
import { MB_DEALER, MB_RENT_ACTIVE, MB_RENT_IDLE, MB_RENT_OFFER, mbMarket, mbRental } from "./mb-demo"

const GAME = { width: 854, height: 432 }
const WIDE = { width: 1440, height: 762 }
const PHONE = { width: 390, height: 796 }
const TOWING: ServiceFrame = { ...GJ_FRAME, vehicles: GJ_FRAME.vehicles.map((v) => (v.ref === "r1" ? { ...v, active: true } : v)), job: GJ_JOB }

/** The production views with demo data, at a fixed size. The bar, the lists and the panels all work; nothing is sent. */
function Demo({ id, size, start, dark = false, panel = "sheet", vehicle = null, open = false, returning = false, rent = MB_RENT_IDLE, desk = GJ_FRAME, order }: { id: string; size: { width: number; height: number }; start: Place; dark?: boolean; panel?: VehiclePanel; vehicle?: string | null; open?: boolean; returning?: boolean; rent?: Frame; desk?: ServiceFrame; order?: string }) {
  const [place, setPlace] = React.useState<Place>(start)
  const [night, setNight] = React.useState(dark)
  const [view, setView] = React.useState<CardView>({ key: vehicle, panel, returning, open })
  const [selling, setSelling] = React.useState(false)
  const rental = mbRental(rent)
  const go = () => setPlace({ section: "go" })
  return (
    <div className="w-full overflow-x-auto">
      <div id={id} className="gp-app flex max-w-none flex-col" style={size}>
        <MobilityFrame section={place.section} onSection={(s) => setPlace(startOf(s))} balance={place.section === "go" ? null : 1240} night={night} onNightChange={setNight}>
          {place.section === "go" ? <GpsView gps={GP_SESSION} night={night} onNightChange={setNight} onGarage={() => setPlace(startOf("vehicles"))} /> : null}
          {place.section === "vehicles" && !place.records ? (
            <VehiclesView fleet={GJ_FLEET} synced truncated={false} catalog={GJ_CATALOG} view={view} onView={setView} desk={{ ...gjDesk(desk), vehicles: desk.vehicles }} market={mbMarket()} rental={rental} waiting={{ ref: "o1", name: "Vulpswagen Tauran" }} plan={GJ_PLAN} player={GJ_PLAYER} night={night} busyMark={null} onToggleMark={() => {}} onRouteVehicle={go} onRoutePlace={go} onRecords={() => setPlace({ section: "vehicles", records: true })} onShop={(shop) => setPlace({ section: "get", shop })} />
          ) : null}
          {place.section === "vehicles" && place.records ? <RecordsPage dealer={MB_DEALER} history={GJ_GARAGE.history ?? []} plan={GJ_PLAN} player={GJ_PLAYER} night={night} initialOrder={order} onRoute={go} onBack={() => setPlace(startOf("vehicles"))} /> : null}
          {place.section === "get" ? (
            <GetView shop={place.shop} onShop={(shop) => { setSelling(false); setPlace({ section: "get", shop }) }} onSell={() => { setSelling(true); setPlace({ section: "get", shop: "used" }) }}>
              {place.shop === "dealer" ? <DealerShop dealer={MB_DEALER} catalog={[]} plan={GJ_PLAN} onRoute={go} /> : null}
              {place.shop === "used" ? <UsedShop market={mbMarket()} fleet={GJ_FLEET} finishName={(finish) => finish} selling={selling} onSelling={setSelling} onSell={(key) => { setSelling(false); setView({ key, panel: "sell", returning: false, open: true }); setPlace(startOf("vehicles")) }} /> : null}
              {place.shop === "rent" ? <RentShop rental={rental} plan={GJ_PLAN} player={GJ_PLAYER} night={night} onRoute={go} onRented={() => setPlace(startOf("vehicles"))} /> : null}
            </GetView>
          ) : null}
        </MobilityFrame>
      </div>
    </div>
  )
}

const VEHICLES: Place = { section: "vehicles", records: false }

/** The whole app in its real sizes: the room of a desk, the window of the game and the column of a phone. */
export function MbMovilidadChapter() {
  return (
    <>
      <Section id="mb-ir" kicker="Movilidad" title="Ir a" lead={<>La portada es el GPS. Una sola barra azul reúne las tres secciones y deja sitio al cartel cuando hay viaje.</>}>
        <Sample title="Ir a · 1440 × 762" code="<MobilityFrame section='go' />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-go-wide" size={WIDE} start={{ section: "go" }} />
        </Sample>
        <Sample title="En el juego · 854 × 432" code="@container mb (max-height: 624px)" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-go-game" size={GAME} start={{ section: "go" }} />
        </Sample>
        <Sample title="Móvil · 390 × 796" code="@container mb (max-width: 720px)" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-go-phone" size={PHONE} start={{ section: "go" }} />
        </Sample>
      </Section>
      <Section id="mb-vehiculos" kicker="Movilidad" title="Mis vehículos" lead={<>Lista, mapa y ficha. En el juego y en el móvil, la ficha ocupa el sitio de la lista.</>}>
        <Sample title="Ficha · 1440 × 762" code="<VehiclesView />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-own-wide" size={WIDE} start={VEHICLES} />
        </Sample>
        <Sample title="Alquilado, de noche" code="<RentalCard />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-rented-wide" size={WIDE} start={VEHICLES} rent={MB_RENT_ACTIVE} vehicle={RENTAL_KEY} dark />
        </Sample>
        <Sample title="Aparcar y guardar" code='panel="parking"' app="gp" canvas={false} padded={false} col>
          <Demo id="mb-parking-wide" size={WIDE} start={VEHICLES} vehicle={GJ_FLEET[0].key} panel="parking" open />
        </Sample>
        <Sample title="Grúa en camino, de noche" code='panel="tow"' app="gp" canvas={false} padded={false} col>
          <Demo id="mb-tow-wide" size={WIDE} start={VEHICLES} vehicle={GJ_FLEET[0].key} panel="tow" desk={TOWING} open dark />
        </Sample>
        <Sample title="Llaves, en el juego" code='panel="keys"' app="gp" canvas={false} padded={false} col>
          <Demo id="mb-keys-game" size={GAME} start={VEHICLES} vehicle={GJ_FLEET[0].key} panel="keys" open />
        </Sample>
        <Sample title="Lista, en el juego" code="open={false}" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-list-game" size={GAME} start={VEHICLES} />
        </Sample>
        <Sample title="Ficha, en el juego" code="open" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-own-game" size={GAME} start={VEHICLES} vehicle={GJ_FLEET[0].key} open />
        </Sample>
        <Sample title="Lista, en el móvil" code="open={false}" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-list-phone" size={PHONE} start={VEHICLES} />
        </Sample>
        <Sample title="Ficha, en el móvil" code="open" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-own-phone" size={PHONE} start={VEHICLES} vehicle={GJ_FLEET[0].key} open />
        </Sample>
        <Sample title="Vender" code='panel="sell"' app="gp" canvas={false} padded={false} col>
          <Demo id="mb-sell-wide" size={WIDE} start={VEHICLES} vehicle="C5A2190E" panel="sell" open />
        </Sample>
      </Section>
      <Section id="mb-conseguir" kicker="Movilidad" title="Conseguir uno" lead={<>Concesionario, segunda mano y alquiler comparten la misma estructura.</>}>
        <Sample title="Concesionario" code="<DealerShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-dealer-wide" size={WIDE} start={{ section: "get", shop: "dealer" }} />
        </Sample>
        <Sample title="Concesionario, en el juego" code="<DealerShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-dealer-game" size={GAME} start={{ section: "get", shop: "dealer" }} />
        </Sample>
        <Sample title="Concesionario, en el móvil" code="<DealerShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-dealer-phone" size={PHONE} start={{ section: "get", shop: "dealer" }} />
        </Sample>
        <Sample title="Segunda mano" code="<UsedShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-used-wide" size={WIDE} start={{ section: "get", shop: "used" }} />
        </Sample>
        <Sample title="Segunda mano, en el juego y de noche" code="<UsedShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-used-game" size={GAME} start={{ section: "get", shop: "used" }} dark />
        </Sample>
        <Sample title="Alquiler, con precio" code="<RentShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-rent-wide" size={WIDE} start={{ section: "get", shop: "rent" }} rent={MB_RENT_OFFER} />
        </Sample>
        <Sample title="Alquiler, en el juego" code="<RentShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-rent-game" size={GAME} start={{ section: "get", shop: "rent" }} rent={MB_RENT_OFFER} />
        </Sample>
        <Sample title="Alquiler, en el móvil" code="<RentShop />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-rent-phone" size={PHONE} start={{ section: "get", shop: "rent" }} />
        </Sample>
      </Section>
      <Section id="mb-recibos" kicker="Movilidad" title="Recibos e historial" lead={<>Cada pago abre su recibo. El de un vehículo por recoger dice dónde está.</>}>
        <Sample title="Recibos" code="<RecordsPage />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-records-wide" size={WIDE} start={{ section: "vehicles", records: true }} order="o1" />
        </Sample>
        <Sample title="Recibos, en el móvil" code="<RecordsPage />" app="gp" canvas={false} padded={false} col>
          <Demo id="mb-records-phone" size={PHONE} start={{ section: "vehicles", records: true }} />
        </Sample>
      </Section>
    </>
  )
}
