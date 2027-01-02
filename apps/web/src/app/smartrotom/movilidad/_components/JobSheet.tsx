"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale } from "next-intl"
import { intlLocale } from "@boffmedia/ui/locale"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { CurrentJob } from "@/app/smartrotom/trabajos/_hooks/useJob"
import type { Job, JobMove } from "@/app/smartrotom/trabajos/_utils/job"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"
import { modelName } from "@/components/smartrotom/vial"
import type { Journey } from "../_hooks/useJourney"
import { movesOf, stepsOf } from "../_utils/steps"
import { Line } from "./Card"
import { Plate } from "./CurrentBar"
import { DispatchSaid } from "./DispatchSaid"
import { MbIcon } from "./icons"
import { Notice } from "./Notice"
import { useJobWords } from "./useJobWords"

const OFFERS = "/smartrotom/gobierno/empleo"

/** The job, over the map: how far it has gone, what it pays and what can be done now. */
export function JobSheet({ current, journey, onRoute, onClose }: { current: CurrentJob; journey: Journey; onRoute: () => void; onClose: () => void }) {
  const { t, title } = useJobWords()
  const { job, parcel } = current
  return (
    <aside className="mb-list mb-task" aria-label={job ? title(job) : t("none")}>
      <header className="mb-task-top">
        {job ? <Plate id="job" icon="parcel" /> : null}
        <div>
          <h2>{job ? t("route", { from: siteName(job.from), to: siteName(job.to) }) : t("none")}</h2>
          {job ? <p>{title(job)}</p> : null}
        </div>
        <button type="button" aria-label={t("close")} onClick={onClose}>
          <MbIcon name="close" />
        </button>
      </header>
      {job ? (
        <JobBody key={`${job.id}:${job.stage}`} job={job} current={current} journey={journey} onRoute={onRoute} />
      ) : parcel.status === "loading" ? (
        <Notice busy title={t("loading")} body={t("loadingBody")} />
      ) : (
        <div className="mb-rows">
          <DispatchSaid dispatch={parcel} />
          <section className="mb-block">
            <p>{parcel.status === "offline" ? t("offline") : t("noneBody")}</p>
            <Link href={OFFERS} className="mb-link mb-task-link">
              {t("offers")}
            </Link>
          </section>
        </div>
      )}
    </aside>
  )
}

function JobBody({ job, current, journey, onRoute }: { job: Job; current: CurrentJob; journey: Journey; onRoute: () => void }) {
  const { t, move, next } = useJobWords()
  const { money } = useDealerFormat()
  const distance = useDistance()
  const source = current.sources[job.kind]
  const blocked = source.busy || source.status === "lost"
  const { main, rest, leave } = movesOf(job)
  const { make, name } = modelName(job.vehicle)
  const send = (m: JobMove) => void current.act(job.kind, m.cmd)
  const route = journey.place && !journey.arrived
  return (
    <>
      <div className="mb-rows">
        <DispatchSaid dispatch={source} />
        <ol className="mb-steps-way">
          {stepsOf(job).map((step) => (
            <li key={step.id} data-state={step.state} aria-current={step.state === "now" ? "step" : undefined}>
              <i>{step.state === "done" ? <MbIcon name="ok" /> : null}</i>
              <span>
                <b>{t(`step.${step.id}`)}</b>
                <small>{step.state === "now" && job.waiting ? next(job) : step.state === "now" && journey.arrived ? t("here", { site: siteName(step.site) }) : siteName(step.site)}</small>
              </span>
              {step.state === "now" && journey.metres !== null ? <span>{distance(journey.metres)}</span> : null}
            </li>
          ))}
        </ol>
        <section className="mb-block">
          {job.until ? (
            <Line label={t("before")}>
              <Hour seconds={job.until} />
            </Line>
          ) : null}
          {job.returning ? null : <Line label={t("pay")}>{money(job.pay)}</Line>}
          <Line label={t("vehicle")}>{`${make} ${name}`.trim()}</Line>
        </section>
        {rest.length > 0 ? (
          <div className="mb-task-moves">
            {rest.map((m) => (
              <button key={m.cmd} type="button" className="mb-link" disabled={blocked} onClick={() => send(m)}>
                {move(job, m)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <footer className="mb-foot">
        {route ? (
          <GpButton wide onClick={onRoute}>
            {t("takeMe", { site: siteName(job.next.site) })}
          </GpButton>
        ) : null}
        {main ? (
          <GpButton tone={route ? "outline" : "accent"} wide loading={source.busy} disabled={blocked} onClick={() => send(main)}>
            {move(job, main)}
          </GpButton>
        ) : null}
        {leave ? (
          <button type="button" className="mb-link" disabled={blocked} onClick={() => send(leave)}>
            {move(job, leave)}
          </button>
        ) : null}
        {leave && job.kind === "parcel" ? <p>{t("leaveFree")}</p> : null}
      </footer>
    </>
  )
}

/** The hour where the player is, not where the page was written. */
function Hour({ seconds }: { seconds: number }) {
  const locale = intlLocale(useLocale())
  return <>{new Date(seconds * 1000).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</>
}
