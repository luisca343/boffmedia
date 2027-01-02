"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useDispatch } from "@/app/smartrotom/trabajos/_hooks/useDispatch"
import { read } from "@/app/smartrotom/trabajos/_components/model"
import { busLine, busRows, readBus, type BusRow } from "@/app/smartrotom/trabajos/_utils/bus"
import { pagesOf } from "@/app/smartrotom/trabajos/_utils/contract"
import { publishedFor } from "@/app/smartrotom/trabajos/_utils/sites"
import { workRoute, type WorkRoute } from "@/app/smartrotom/trabajos/_utils/route"
import { MOVILIDAD_PATH } from "@/app/smartrotom/movilidad/_utils/place"
import { setPendingRoadDestination } from "@/services/mcef/roads/pendingDestination"
import { Button, Skeleton, type IconName } from "../boletin"
import { Closed, Said, State, WorkMap, type StateTone } from "./pieces"
import type { Roads } from "./useRoads"
import { useWords } from "./useWords"

const STATE: Record<NonNullable<BusRow["state"]>, [StateTone, IconName]> = { depot: ["ok", "check"], relief: ["ojo", "clock"], moving: ["azul", "arrow"], out: ["mal", "warn"] }
const whole = (f: { lines?: string[] }) => (f.lines?.length ?? 0) > 0

/** The free bus: its stops, its buses and, for who has the trade, the shift. */
export function Transporte({ roads, picked, onPick }: { roads: Roads; picked: string | null; onPick: (id: string | null) => void }) {
  const { t } = useWords()
  const [reading, setReading] = React.useState<string>(read.bus)
  const buses = useDispatch({ reading, whole })
  const router = useRouter()
  const line = busLine(buses.frame)
  const names = line?.stops.join("|") ?? ""
  const { stops, route } = React.useMemo(() => {
    const found = names.split("|").flatMap((name) => publishedFor(roads?.plan ?? null, name, null) ?? [])
    const legs = found.slice(1).map((stop, i) => workRoute(roads?.view ?? null, found[i], stop))
    const whole: WorkRoute | null = legs.length > 0 && legs.every((leg) => leg !== null) ? { points: legs.flatMap((l) => l!.points), metres: legs.reduce((sum, l) => sum + l!.metres, 0), codes: [] } : null
    return { stops: found, route: whole }
  }, [names, roads])

  if (buses.status === "loading") return <Skeleton />
  if (buses.status === "offline") return <Closed title={t("offlineTitle")} body={t("offlineBody")} />
  if (!line) return buses.status === "lost" ? <div className="page"><Said dispatch={buses} /></div> : <Closed title={t("bus.noneTitle")} body={buses.frame?.message || buses.message || t("bus.noneBody")} />

  const rows = busRows(buses.frame)
  const pages = pagesOf(buses.frame, Number(reading.split(":")[2]))
  const go = (name: string, at: { x: number; z: number }) => {
    setPendingRoadDestination({ kind: "place", label: name, x: at.x, z: at.z })
    router.push(MOVILIDAD_PATH)
  }
  return (
    <div className="page scroll">
      <div className="em-dos">
        <div>
          <h2 className="h2">{t("bus.line", { code: line.code })}</h2>
          <p className="lead mut">{t("bus.lead", { schedule: line.schedule })}</p>
          <ol className="em-par">
            {line.stops.map((name, i) => {
              const at = publishedFor(roads?.plan ?? null, name, null)
              return (
                <li key={`${i}-${name}`}>
                  <span>
                    <b>{name}</b>
                    <small>{i === 0 || i === line.stops.length - 1 ? t("bus.end") : t("bus.stop")}</small>
                  </span>
                  {at ? (
                    <Button size="sm" onClick={() => go(at.name, at)}>
                      {t("takeMe")}
                    </Button>
                  ) : null}
                </li>
              )
            })}
          </ol>
          <h3 className="h3 em-sub">{t("bus.buses")}</h3>
          {rows.length === 0 ? <p className="mut">{t("bus.noBuses")}</p> : null}
          <ul className="em-bus">
            {rows.map((row) => (
              <li key={row.id}>
                <button type="button" aria-expanded={row.id === picked} onClick={() => onPick(row.id === picked ? null : row.id)}>
                  <b>{row.name}</b>
                  {row.state ? (
                    <State tone={STATE[row.state][0]} icon={STATE[row.state][1]}>
                      {row.state === "moving" ? t("bus.state.moving", { to: row.to }) : t(`bus.state.${row.state}`)}
                    </State>
                  ) : (
                    <span className="mut">{row.raw}</span>
                  )}
                </button>
                {row.id === picked ? <BusDetail key={row.id} id={row.id} /> : null}
              </li>
            ))}
          </ul>
          {pages.previous || pages.next ? (
            <div className="em-pag">
              <Button size="sm" disabled={!pages.previous} onClick={() => setReading(`bus:${pages.previous}`)}>
                {t("previous")}
              </Button>
              <Button size="sm" disabled={!pages.next} onClick={() => setReading(`bus:${pages.next}`)}>
                {t("next")}
              </Button>
            </div>
          ) : null}
        </div>
        <div>
          <WorkMap plan={roads?.plan ?? null} stops={stops} route={route} />
        </div>
      </div>
    </div>
  )
}

/** One bus: where it goes, who is on it and what the reader can do about it now. The server decides who can drive. */
function BusDetail({ id }: { id: string }) {
  const { t, money, distance } = useWords()
  const dispatch = useDispatch({ reading: `bus:view:${id}`, whole, follow: (f) => f !== null })
  const bus = readBus(dispatch.frame)
  if (!bus) return dispatch.status === "loading" ? <p className="mut em-busd">{t("bus.asking")}</p> : <div className="em-busd"><Said dispatch={dispatch} /></div>
  return (
    <div className="em-busd">
      <Said dispatch={dispatch} />
      {bus.towards ? <p>{t("bus.towards", { to: bus.towards, next: bus.next })}</p> : null}
      {bus.door ? <p className="mut">{t("bus.aboard", { door: bus.door, count: bus.aboard ?? 0, standing: bus.standing ?? 0 })}</p> : null}
      {bus.asked ? <State tone="azul" icon="bell">{t("bus.asked")}</State> : null}
      {bus.stopped ? <State tone="mal" icon="warn">{t("bus.stopped")}</State> : null}
      {bus.legs.length > 0 ? (
        <table className="em-tab">
          <tbody>
            {bus.legs.map((leg) => (
              <tr key={`${leg.from}-${leg.to}`}>
                <td>{t("route", { from: leg.from, to: leg.to })}</td>
                <td className="ocu">{distance(leg.metres)}</td>
                <td>{money(leg.pay)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {bus.paid === false ? <p className="mut">{t("bus.unpaidNote")}</p> : null}
      {bus.moves.length > 0 ? (
        <div className="em-tur">
          {bus.moves.map(({ cmd, move }, i) => (
            <Button key={cmd} tone={i === 0 ? "civ" : undefined} disabled={dispatch.busy || dispatch.status === "lost"} onClick={() => void dispatch.send(cmd)}>
              {t(`bus.moves.${move}`)}
            </Button>
          ))}
        </div>
      ) : (
        <p className="mut">{t("bus.needTrade")}</p>
      )}
    </div>
  )
}
