"use client"

import { useId } from "react"
import { useFormatter, useTranslations } from "next-intl"
import type { Oficio, OficioHolder } from "../../_types"
import { isSameDay, oficioState } from "../../_utils/oficios"
import { Button, Empty, Head, Why } from "../boletin"

/** «hoy, 13:20» or «24 de diciembre». */
function useWhen(now: number) {
  const t = useTranslations("boletin.despacho.poblacion.oficios")
  const format = useFormatter()
  return (iso: string) =>
    isSameDay(iso, now)
      ? t("today", { time: format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit" }) })
      : format.dateTime(new Date(iso), { day: "numeric", month: "long" })
}

/**
 * The trades and who holds each one. Every trade says first whether the game server has the same list, because a
 * change only counts in the game once it is there. It draws what it is given: the calls live in `OficiosTab`.
 */
export function OficiosBoard({
  oficios,
  now,
  locked,
  why,
  retrying,
  onGive,
  onTake,
  onRetry,
}: {
  oficios: Oficio[]
  now: number
  /** The reader cannot give or take trades; `why` is the sentence that says so. */
  locked: boolean
  why: string | null
  retrying: boolean
  onGive: (oficio: Oficio) => void
  onTake: (oficio: Oficio, holder: OficioHolder) => void
  onRetry: () => void
}) {
  const t = useTranslations("boletin.despacho.poblacion.oficios")
  const whyId = useId()
  const when = useWhen(now)

  return (
    <div className="page scroll">
      <div className="in">
        {oficios.map((oficio) => {
          const state = oficioState(oficio, now)
          const name = t(`trades.${oficio.id}.name`)
          return (
            <section key={oficio.id} className="of-trade" aria-label={name}>
              <div className="of-state" data-state={state} role="status">
                <p>
                  {state === "waiting" ? (
                    <>
                      <b>{t("state.waitingTitle")}</b> {t("state.waiting", { count: oficio.pending })}
                    </>
                  ) : (
                    t(`state.${state}`)
                  )}
                </p>
                {oficio.checkedAt && state !== "waiting" && <span className="mut">{t("state.checked", { when: when(oficio.checkedAt) })}</span>}
                {state === "waiting" && !locked && (
                  <Button size="sm" loading={retrying} onClick={onRetry}>
                    {t("state.retry")}
                  </Button>
                )}
              </div>

              <div className="of-head">
                <div className="gb-grow">
                  <h2 className="h2">{name}</h2>
                  <p className="mut">
                    {t(`trades.${oficio.id}.can`)} {oficio.holders.length > 0 && t("held", { count: oficio.holders.length })}
                  </p>
                </div>
                <Button tone="pri" icon="plus" disabled={locked} aria-describedby={locked && why ? whyId : undefined} onClick={() => onGive(oficio)}>
                  {t("give")}
                </Button>
              </div>

              {oficio.holders.length === 0 ? (
                <Empty title={t("emptyTitle", { trade: name })} body={t(`trades.${oficio.id}.empty`)} />
              ) : (
                <div role="table" aria-label={t("tableLabel", { trade: name })}>
                  <div className="of-line of-cols kick" role="row">
                    <span role="columnheader">{t("cols.person")}</span>
                    <span role="columnheader">{t("cols.since")}</span>
                    <span role="columnheader" className="of-by">
                      {t("cols.by")}
                    </span>
                    <span role="columnheader">{t("cols.server")}</span>
                    <span role="columnheader">
                      <span className="sr-only">{t("cols.actions")}</span>
                    </span>
                  </div>
                  {oficio.holders.map((h) => (
                    <div key={h.uuid} className="of-line" role="row">
                      <span className="of-who" role="cell">
                        <Head name={h.username} size={32} />
                        <span className="gb-b ell">{h.username ?? t("noName")}</span>
                      </span>
                      <span className="of-since mut" role="cell">
                        {when(h.since)}
                      </span>
                      <span className="of-by mut ell" role="cell">
                        {h.grantedBy ? (h.grantedBy.username ?? t("noName")) : t("imported")}
                      </span>
                      <span className="of-mark" data-on={h.applied} role="cell">
                        <i aria-hidden="true" />
                        {h.applied ? t("applied") : t("waiting")}
                      </span>
                      <span className="of-take" role="cell">
                        <Button
                          size="sm"
                          disabled={locked}
                          aria-label={t("takeFrom", { name: h.username ?? t("noName"), trade: name })}
                          aria-describedby={locked && why ? whyId : undefined}
                          onClick={() => onTake(oficio, h)}
                        >
                          {t("take")}
                        </Button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
        {locked && why && (
          <p className="of-foot">
            <Why id={whyId}>{why}</Why>
          </p>
        )}
        <p className="of-foot">{t("foot")}</p>
        <p className="of-foot">{t("footAdmin")}</p>
      </div>
    </div>
  )
}
