"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useJob } from "@/app/smartrotom/trabajos/_hooks/useJob"
import { landPilot } from "@/app/smartrotom/trabajos/_utils/pilot"
import { empleoQuery, EMPLEO_TABS, readEmpleo, type EmpleoTab } from "../../_utils/empleo"
import { Button, Tabs } from "../boletin"
import { Contratos } from "./Contratos"
import { NuevoContrato } from "./NuevoContrato"
import { Ofertas } from "./Ofertas"
import { Oficios } from "./Oficios"
import { Transporte } from "./Transporte"
import { useRoads } from "./useRoads"
import { useWords } from "./useWords"

/** The pilot of the development server only has couriers. */
const TABS: readonly EmpleoTab[] = landPilot ? ["ofertas", "oficios"] : EMPLEO_TABS

/**
 * Sede › Empleo: where work is taken. What happens on the road (loading, delivering, leaving the vehicle) is in
 * Movilidad, beside the map; here the player finds the work, accepts it and answers for a contract.
 */
export function Empleo() {
  const { t } = useWords()
  const router = useRouter()
  const pathname = usePathname()
  const place = readEmpleo(useSearchParams())
  const roads = useRoads()
  const current = useJob()
  const tab = TABS.includes(place.tab) ? place.tab : "ofertas"
  const root = React.useRef<HTMLDivElement>(null)
  /** On a phone the row of tabs is wider than the screen: the open one is always in sight. */
  React.useEffect(() => {
    root.current?.querySelector("[role=tab][aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [tab])
  const open = (next: EmpleoTab, id?: string | null) => router.push(pathname + empleoQuery(next, id), { scroll: false })

  return (
    <div className="em" ref={root}>
      <header className="top">
        <div className="em-top">
          <div className="gb-grow">
            <h1 className="h1">{t("title")}</h1>
            <p className="sub">{t("sub")}</p>
          </div>
          {tab === "contratos" && !place.nuevo ? (
            <Button tone="pri" icon="plus" onClick={() => open("contratos", "nuevo")}>
              {t("new.title")}
            </Button>
          ) : null}
        </div>
      </header>
      <Tabs label={t("title")} idBase="empleo" items={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))} value={tab} onChange={(id) => open(id as EmpleoTab)} />
      <div className="em-panel" role="tabpanel" id="empleo-panel" aria-labelledby={`empleo-${tab}`}>
        {tab === "ofertas" ? <Ofertas current={current} roads={roads} picked={place.id} onPick={(id) => open("ofertas", id)} /> : null}
        {tab === "transporte" ? <Transporte roads={roads} picked={place.id} onPick={(id) => open("transporte", id)} /> : null}
        {tab === "contratos" ? (
          place.nuevo ? (
            <NuevoContrato onDone={(id) => open("contratos", id)} />
          ) : (
            <Contratos current={current} roads={roads} picked={place.id} onPick={(id) => open("contratos", id)} />
          )
        ) : null}
        {tab === "oficios" ? <Oficios onTurnos={TABS.includes("transporte") ? () => open("transporte") : null} /> : null}
      </div>
    </div>
  )
}
