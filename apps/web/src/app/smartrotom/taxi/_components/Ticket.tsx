"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useSay } from "../_hooks/useSay"
import { BONO_BOXES, type TicketAct, type TicketModel } from "../_utils/ticket"
import { Icon } from "./Icon"

interface TicketProps {
  model: TicketModel
  isFavorite: boolean
  onToggleFavorite: (stopId: string) => void
  desglose: boolean
  onToggleDesglose: () => void
  onClose: () => void
  /** The pay button was pressed; `viaKeyboard` is `event.detail === 0`. */
  onPay: (viaKeyboard: boolean) => void
  onPayBlur: () => void
  onAct: (id: TicketAct) => void
  /** Consulta: measure the fares from this stop. */
  onOrigin: (stopId: string) => void
  /** Acompañantes: invite this player. */
  onInvite: (riderUuid: string) => void
  /** Acompañantes: take an invitation back. */
  onWithdraw: (invitationId: string) => void
}

/**
 * The ticket: a paper slip that says what the trip costs and, once it is paid, that it was.
 * It renders `ticketModel()` and decides nothing — every state, line and label comes from the
 * model, so what the screen says and what is tested are the same thing.
 */
export function Ticket({ model, isFavorite, desglose, ...on }: TicketProps) {
  const t = useTranslations("taxi")

  const say = useSay()

  const m = model
  const aviso = m.aviso

  return (
    <aside className={cn("tx-tk", m.variant === "pay" && "tx-tk-pay", m.variant === "vacio" && "tx-tk-vacio")} aria-label={t("ticket.aria")}>
      <div className="tx-tk-paper">
        <div className="tx-tk-head">
          {m.code ? <span className="tx-code">{m.code}</span> : null}
          <div className="tx-tk-head-t">
            <span className="tx-tk-kicker">{say(m.kicker)}</span>
            <h2 className="tx-tk-title" tabIndex={-1} data-tx-title>
              {say(m.title)}
            </h2>
            {m.sub ? <span className="tx-tk-sub">{say(m.sub)}</span> : null}
          </div>
          {m.more ? (
            <button type="button" className="tx-tk-more" onClick={on.onToggleDesglose} aria-expanded={desglose} aria-label={say(m.more)} title={say(m.more)}>
              <span className="tx-tk-more-t">{say(m.more)}</span>
              <Icon name="chevU" size={14} className={desglose ? "" : "rotate-180"} />
            </button>
          ) : null}
          {m.starFor ? (
            <button
              type="button"
              className={cn("tx-star", isFavorite && "tx-on")}
              onClick={() => on.onToggleFavorite(m.starFor!)}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? t("ticket.unstar") : t("ticket.star")}
            >
              <Icon name="star" size={16} />
            </button>
          ) : null}
          {m.showClose ? (
            <button type="button" className="tx-tk-x" onClick={on.onClose} aria-label={t("ticket.close")}>
              <Icon name="x" size={16} />
            </button>
          ) : null}
        </div>

        <div className="tx-tk-detail">
          {m.seal ? <span className="tx-sello">{say(m.seal)}</span> : null}
          {m.paragraph ? <p className="tx-tk-p">{say(m.paragraph)}</p> : null}
          {m.progress ? (
            <div className="tx-prog" aria-hidden="true">
              <i />
            </div>
          ) : null}
          {m.consulta ? (
            <div className="tx-grupo">
              <div className="tx-grupo-h">
                <span className="tx-tk-kicker">{t("ticket.consulta.where")}</span>
                <span>{say(m.consulta.now)}</span>
              </div>
              <div className="tx-origenes" role="group" aria-label={t("ticket.consulta.where")}>
                {m.consulta.options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={cn("tx-origen-b", o.on && "tx-on")}
                    aria-pressed={o.on}
                    title={o.name}
                    aria-label={t("ticket.consulta.leaveFrom", { stop: o.name })}
                    onClick={() => on.onOrigin(o.id)}
                  >
                    {o.code}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {m.route ? (
            <div className="tx-ruta">
              {m.route.from ? (
                <>
                  <span className="tx-ruta-o" />
                  <div className="tx-ruta-t">
                    <b>{say(m.route.from.title)}</b>
                    <span>{m.route.from.sub}</span>
                  </div>
                  <span className="tx-ruta-l" />
                  <span className="tx-ruta-s" />
                </>
              ) : null}
              <span className="tx-ruta-d" />
              <div className="tx-ruta-t">
                <b>{say(m.route.to.title)}</b>
                <span>{m.route.to.sub}</span>
              </div>
            </div>
          ) : null}
          {m.event ? (
            <div className="tx-tk-ev">
              <Icon name="flag" size={16} />
              <div>
                <b>{m.event.title}</b>
                <span>{say(m.event.sub)}</span>
              </div>
            </div>
          ) : null}
          {m.group ? (
            <div className="tx-grupo">
              <div className="tx-grupo-h">
                <span className="tx-tk-kicker">{t("ticket.group.title")}</span>
                <span>{say(m.group.sub)}</span>
              </div>
              {m.group.rows.map((row) => (
                <div key={row.uuid} className={cn("tx-rider", row.tone === "far" && "tx-lejos", row.tone === "ok" && "tx-ok")}>
                  <span className="tx-rider-a" aria-hidden="true">
                    {row.initials}
                  </span>
                  <span className="tx-rider-t">
                    <b>{row.name}</b>
                    <span>{say(row.status)}</span>
                  </span>
                  <button
                    type="button"
                    className="tx-rider-b"
                    disabled={row.action.disabled}
                    aria-label={say(row.action.aria)}
                    onClick={() => (row.action.kind === "withdraw" ? row.action.invitationId && on.onWithdraw(row.action.invitationId) : on.onInvite(row.uuid))}
                  >
                    {say(row.action.label)}
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          {m.lines.length ? (
            <div className="tx-lines">
              {m.lines.map((l, i) => (
                <div key={i} className={cn("tx-ln", l.tone === "strong" && "tx-fuerte", l.tone === "neg" && "tx-neg")}>
                  <span>{say(l.label)}</span>
                  <b>{say(l.value)}</b>
                </div>
              ))}
            </div>
          ) : null}
          {m.saldo ? (
            <div className="tx-tk-saldo">
              <span>{t("ticket.yourBalance")}</span>
              <span>
                <b>{m.saldo.before}</b>
                <Icon name="chevR" size={13} />
                <b>{say(m.saldo.after)}</b>
              </span>
            </div>
          ) : null}
          {m.punch != null ? (
            <div className="tx-tk-punch" aria-hidden="true">
              {Array.from({ length: BONO_BOXES }, (_, i) => (
                <span key={i} className={cn("tx-tk-pc", i < m.punch! && "tx-hecho")}>
                  {i + 1}
                </span>
              ))}
              <span className="tx-tk-pc tx-gratis">{t("bono.free")}</span>
            </div>
          ) : null}
          {m.bono ? (
            <div className="tx-tk-bono">
              <Icon name="gift" size={15} />
              <span>{say(m.bono)}</span>
            </div>
          ) : null}
          {aviso ? (
            <div className={cn("tx-tk-aviso", aviso.tone === "bad" && "tx-bad", aviso.tone === "ok" && "tx-ok")} role="status">
              <b>
                <Icon name="alert" size={16} />
                {say(aviso.title)}
              </b>
              {aviso.body ? <span>{say(aviso.body)}</span> : null}
              {aviso.link ? (
                <Link className="tx-lnk" href={aviso.link.href}>
                  {say(aviso.link.label)}
                  <Icon name="ext" size={13} />
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="tx-tk-foot">
          <div className={cn("tx-meter", m.meter.tone === "idle" && "tx-idle", m.meter.tone === "run" && "tx-run")}>
            <span className="tx-meter-l">{say(m.meter.label)}</span>
            <b className="tx-meter-n">{m.meter.total}</b>
          </div>
          {m.pay ? (
            <>
              <button
                type="button"
                className={cn("tx-pay", m.pay.armed && "tx-armed", m.pay.armed && m.pay.viaKeyboard && "tx-tecla")}
                data-tx-pay
                disabled={m.pay.disabled}
                onClick={(e) => on.onPay(e.detail === 0)}
                onBlur={on.onPayBlur}
              >
                <span>{say(m.pay.label)}</span>
                <i className="tx-pay-bar" />
              </button>
              <span className="tx-pay-hint">{m.pay.hint ? say(m.pay.hint) : ""}</span>
            </>
          ) : null}
          {m.acts.length ? (
            <div className="tx-acts">
              {m.acts.map((a) => (
                <button key={a.id} type="button" className={cn("tx-act", a.primary && "tx-pri")} onClick={() => on.onAct(a.id)}>
                  {say(a.label)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
