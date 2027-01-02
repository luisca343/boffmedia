"use client"

import * as React from "react"
import type { CurrentJob } from "@/app/smartrotom/trabajos/_hooks/useJob"
import { freightOf, MODULES, parcelOf, type ModuleId, type Spot } from "@/app/smartrotom/trabajos/_utils/job"
import { landPilot } from "@/app/smartrotom/trabajos/_utils/pilot"
import { workRoute } from "@/app/smartrotom/trabajos/_utils/route"
import { publishedFor } from "@/app/smartrotom/trabajos/_utils/sites"
import { modelName } from "@/components/smartrotom/vial"
import { JOB_HREF } from "../../_utils/empleo"
import { BackButton, Button, DetailPane, Empty, Facts, Rows, Skeleton, Split } from "../boletin"
import { LinkButton } from "../sede/LinkButton"
import { Closed, Said, SideView, State, Warning, WorkMap } from "./pieces"
import type { Roads } from "./useRoads"
import { useWords } from "./useWords"

const FILTERS = ["todas", "mensajeria", "carga"] as const
type Filter = (typeof FILTERS)[number]

type Terms = { from: string; to: string; fromAt: Spot | null; toAt: Spot | null; metres: number; minutes: number; pay: number; lots: number | null; details: string[] }
type Offer = { id: "paquete" | ModuleId; kind: "parcel" | "freight"; vehicle: string; /** Missing until the player asks for one. */ terms: Terms | null; accept: string | null }

const spot = (coords: unknown): Spot | null => (Array.isArray(coords) && coords.length >= 3 ? { x: coords[0], z: coords[2] } : null)

function offersOf({ parcel, freight }: CurrentJob): Offer[] {
  const out: Offer[] = []
  const ticket = parcelOf(parcel.frame)
  if (ticket?.step === "OFFER") {
    out.push({
      id: "paquete",
      kind: "parcel",
      vehicle: "vespiquen",
      accept: `accept:${ticket.id}`,
      terms: { from: ticket.origin, to: ticket.destination, fromAt: spot(parcel.frame?.origin), toAt: spot(parcel.frame?.destination), metres: ticket.metres, minutes: ticket.minutes, pay: ticket.gross, lots: null, details: [] },
    })
  }
  if (landPilot || freight.status !== "ready") return out
  const asked = freightOf(freight.frame)
  for (const { id, vehicle } of MODULES) {
    const mine = asked?.state === "OFFER" && asked.module === id ? asked : null
    out.push({
      id,
      kind: "freight",
      vehicle,
      accept: mine ? `freight:accept:${mine.id}:${mine.version}` : null,
      terms: mine ? { from: mine.origin, to: mine.target, fromAt: null, toAt: mine.at, metres: mine.metres, minutes: mine.minutes, pay: mine.pay, lots: mine.lots.length, details: mine.details } : null,
    })
  }
  return out
}

/**
 * The parcel of the nearest depot, always with its price, and one row for each kind of cargo: its price and its way
 * are worked out by the server when the player asks for an offer.
 */
export function Ofertas({ current, roads, picked, onPick }: { current: CurrentJob; roads: Roads; picked: string | null; onPick: (id: string | null) => void }) {
  const words = useWords()
  const { t, money, distance, site, cargo } = words
  const [filter, setFilter] = React.useState<Filter>("todas")
  const { parcel, freight, job } = current
  // Just accepted here: the page says so instead of «you already carry one».
  const [taken, setTaken] = React.useState<string | null>(null)

  if (parcel.status === "loading") return <Skeleton />
  if (parcel.status === "offline") return <Closed title={t("offlineTitle")} body={t("offlineBody")} />

  const all = offersOf(current)
  const offers = all.filter((o) => filter === "todas" || (o.kind === "parcel") === (filter === "mensajeria"))
  const offer = offers.find((o) => o.id === picked) ?? offers[0] ?? null
  const title = (o: Offer) => (o.kind === "parcel" && o.terms ? t("job.parcel", { to: site(o.terms.to) }) : cargo(o.id))
  /** Looking at another offer leaves the news of the accepted one behind. */
  const pick = (id: string) => {
    setTaken(null)
    onPick(id)
  }
  const accept = async (o: Offer) => {
    if (!o.accept) return
    const answer = await current.act(o.kind, o.accept)
    const id = answer?.job?.id ?? answer?.id
    if (id && o.accept.includes(id) && answer?.job?.step !== "OFFER" && answer?.state !== "OFFER") setTaken(id)
  }

  return (
    <Split
      open={picked !== null}
      listLabel={t("tabs.ofertas")}
      header={
        landPilot ? null : (
          <div className="em-fil" role="group" aria-label={t("filter.label")}>
            {FILTERS.map((key) => (
              <button key={key} type="button" aria-pressed={key === filter} onClick={() => setFilter(key)}>
                {t(`filter.${key}`)}
              </button>
            ))}
          </div>
        )
      }
      list={
        offers.length === 0 ? (
          <Empty title={t("noneTitle")} body={parcel.frame?.message || t("noneBody")} action={{ label: t("check"), onClick: parcel.refresh }} />
        ) : (
          <Rows label={t("tabs.ofertas")}>
            {offers.map((o) => (
              <button key={o.id} type="button" className="row" aria-current={o === offer && !(job && taken === job.id) ? "true" : undefined} onClick={() => pick(o.id)}>
                <SideView model={o.vehicle} width={84} height={42} />
                <span>
                  <span className="t">{title(o)}</span>
                  <span className="s">{o.terms ? t("fromTo", { from: site(o.terms.from), to: site(o.terms.to), distance: distance(o.terms.metres) }) : t("withVehicle", { name: modelName(o.vehicle).name })}</span>
                </span>
                {o.terms ? <span className="im">{money(o.terms.pay)}</span> : null}
              </button>
            ))}
          </Rows>
        )
      }
      detail={
        job && (taken === job.id || !offer) ? (
          <Taken current={current} just={taken === job.id} onBack={() => onPick(null)} roads={roads} />
        ) : offer ? (
          <OfferDetail key={offer.id} offer={offer} title={title(offer)} current={current} roads={roads} onBack={() => onPick(null)} onAccept={() => void accept(offer)} onAsk={() => void freight.send(`freight:offer:${offer.id}`)} />
        ) : (
          <main className="det" />
        )
      }
    />
  )
}

function OfferDetail({ offer, title, current, roads, onBack, onAccept, onAsk }: { offer: Offer; title: string; current: CurrentJob; roads: Roads; onBack: () => void; onAccept: () => void; onAsk: () => void }) {
  const { t, money, distance, site, jobTitle } = useWords()
  const { terms } = offer
  const source = current.sources[offer.kind]
  const sea = offer.vehicle === "wailord"
  const { route, goal } = useWay(roads, terms && { ...terms, sea })
  const vehicle = modelName(offer.vehicle).name
  const { job } = current
  const facts = terms
    ? [
        { label: t("facts.pay"), value: money(terms.pay) },
        { label: t("facts.distance"), value: distance(terms.metres) },
        { label: t("facts.time"), value: t("minutes", { count: terms.minutes }) },
        terms.lots ? { label: t("facts.lots"), value: terms.lots } : { label: t("facts.trade"), value: t("noTrade") },
      ]
    : []
  return (
    <DetailPane
      bar={
        job ? (
          <LinkButton href={JOB_HREF} tone="civ" size="lg">
            {t("seeJob")}
          </LinkButton>
        ) : offer.accept ? (
          <>
            <Button tone="civ" size="lg" loading={source.busy} disabled={source.status === "lost"} onClick={onAccept}>
              {t("accept")}
            </Button>
            {offer.kind === "freight" ? (
              <Button size="lg" disabled={source.busy} onClick={onAsk}>
                {t("another")}
              </Button>
            ) : null}
            <span className="why">{offer.kind === "parcel" ? t("leaveFree") : t("noTradeNeeded")}</span>
          </>
        ) : (
          <>
            <Button tone="civ" size="lg" loading={source.busy} onClick={onAsk}>
              {t("ask")}
            </Button>
            <span className="why">{t("askWhy")}</span>
          </>
        )
      }
    >
      <BackButton onClick={onBack} label={t("backOffers")} />
      <Said dispatch={source} />
      {job ? (
        <Warning>
          <b>{t("busyTitle")}</b> {t("busyBody", { name: jobTitle(job) })}
        </Warning>
      ) : null}
      <h2 className="h2">{title}</h2>
      <p className="lead mut">
        {terms ? (route && route.codes.length > 0 ? t("routeBy", { from: site(terms.from), to: site(terms.to), roads: route.codes.join(", ") }) : t("route", { from: site(terms.from), to: site(terms.to) })) : t(`about.${offer.id}`)}
      </p>
      {facts.length > 0 ? <Facts items={facts} /> : null}
      <WorkMap plan={roads?.plan ?? null} route={route} goal={goal} />
      <div className="em-cond">
        <SideView model={offer.vehicle} width={offer.terms ? 110 : 220} height={offer.terms ? 50 : 100} />
        <div>
          <p>{offer.kind === "parcel" && terms ? t("bikeNote", { to: site(terms.to) }) : t("cargoNote", { name: vehicle })}</p>
          {terms && terms.details.length > 0 ? (
            <ul className="em-det">
              {terms.details.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </DetailPane>
  )
}

/** The job the player has just taken, or the one under way: from here it is followed in Movilidad. */
function Taken({ current, just, roads, onBack }: { current: CurrentJob; just: boolean; roads: Roads; onBack: () => void }) {
  const { t, money, site, hour, jobTitle } = useWords()
  const job = current.job!
  const source = current.sources[job.kind]
  const leave = job.moves.find((m) => m.move === "cancel" || m.move === "quit")
  const { route, goal } = useWay(roads, { from: job.from, to: job.to, fromAt: job.stage === 0 ? job.next.at : null, toAt: job.stage === 0 ? null : job.next.at, sea: job.vehicle === "wailord" })
  return (
    <DetailPane
      bar={
        <>
          <LinkButton href={JOB_HREF} tone="civ" size="lg">
            {t("follow")}
          </LinkButton>
          {leave ? (
            <Button size="lg" loading={source.busy} disabled={source.status === "lost"} onClick={() => void current.act(job.kind, leave.cmd)}>
              {t("leave")}
            </Button>
          ) : null}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("backOffers")} />
      {source.status === "lost" || source.message ? <Said dispatch={source} /> : null}
      {just ? (
        <Warning tone="ok">
          <b>{t("takenTitle")}</b> {t("takenBody", { from: site(job.from) })}
        </Warning>
      ) : null}
      <h2 className="h2">{jobTitle(job)}</h2>
      <p className="lead mut">{t("route", { from: site(job.from), to: site(job.to) })}</p>
      <p style={{ marginTop: 12 }}>{job.until ? <State tone="ojo" icon="clock">{t("before", { time: hour(job.until) })}</State> : <State tone="azul" icon="clock">{t("underWay", { amount: money(job.pay) })}</State>}</p>
      <WorkMap plan={roads?.plan ?? null} route={route} goal={goal} />
    </DetailPane>
  )
}

/** The way of a job on the public network: from the exact place when the server tells it, or from the town of its name. */
export function useWay(roads: Roads, way: { from: string; to: string; fromAt?: Spot | null; toAt?: Spot | null; sea?: boolean } | null) {
  const { from = "", to = "", fromAt, toAt, sea = false } = way ?? {}
  const { site } = useWords()
  const fx = fromAt?.x
  const fz = fromAt?.z
  const tx = toAt?.x
  const tz = toAt?.z
  return React.useMemo(() => {
    if (!roads || !to) return { route: null, goal: null }
    const start = fx !== undefined && fz !== undefined ? { x: fx, z: fz } : publishedFor(roads.plan, from, null)
    const end = tx !== undefined && tz !== undefined ? { x: tx, z: tz } : publishedFor(roads.plan, to, null)
    return { route: sea ? null : workRoute(roads.view, start, end), goal: end ? { x: end.x, z: end.z, name: site(to) } : null }
  }, [roads, from, to, fx, fz, tx, tz, sea, site])
}
