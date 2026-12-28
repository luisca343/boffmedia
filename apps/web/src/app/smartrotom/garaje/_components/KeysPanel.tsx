"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import type { ServiceAction, ServiceFrame } from "@/services/mcef/mcefApi"
import type { FleetEntry } from "../_types/fleet"
import { MAX_KEYS, PLAYER_NAME } from "../_utils/service"
import { GjAsk, GjButton } from "./ui"

type Question = { action: "lend" | "revoke" | "leave"; value?: string; name: string }

/**
 * Who has a key. The owner lends one by name for a day or until they take it back, and switches the cargo and the tow
 * truck for each person; someone who was lent the vehicle sees their own key and can give it back.
 */
export function KeysPanel({ entry, frame, blocked, onSend }: { entry: FleetEntry; frame: ServiceFrame; blocked: boolean; onSend: (action: ServiceAction, value?: string, name?: string) => void }) {
  const t = useTranslations("garaje.keys")
  const td = useTranslations("garaje.desk")
  const locale = useLocale()
  const [name, setName] = React.useState("")
  const [duration, setDuration] = React.useState<"24h" | "indefinido">("24h")
  const [asking, setAsking] = React.useState<Question | null>(null)
  const id = React.useId()

  const owner = entry.owned
  const locked = blocked || frame.busy || asking !== null
  const left = Math.max(0, MAX_KEYS - frame.loans.length)
  const until = (time: number) => (time ? t("until", { date: new Date(time).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) }) : owner ? t("forever") : t("foreverMine"))
  const question = (q: Question) =>
    q.action === "lend" ? t("askLend", { model: entry.model, name: q.name }) : q.action === "revoke" ? t("askRemove", { name: q.name }) : t("askLeave", { model: entry.model })

  return (
    <>
      <div className="gj-panel-body">
        <p className="gj-lead">{owner ? t("lead") : t("myLead")}</p>
        {owner && frame.loans.length === 0 ? <p className="gj-lead">{t("none")}</p> : null}
        {frame.loans.map((loan) => (
          <section key={loan.name} className="gj-key" aria-label={loan.name}>
            <header>
              <div>
                <h3>{loan.name}</h3>
                <p>{until(loan.until)}</p>
              </div>
              {owner ? (
                <button type="button" className="gj-link" disabled={locked} aria-label={t("removeLabel", { name: loan.name })} onClick={() => setAsking({ action: "revoke", name: loan.name })}>
                  {t("remove")}
                </button>
              ) : null}
            </header>
            {(["cargo", "help"] as const).map((permit) =>
              owner ? (
                <button key={permit} type="button" role="switch" aria-checked={loan[permit]} className="gj-switch" disabled={locked} onClick={() => onSend(permit, loan[permit] ? "no" : "si", loan.name)}>
                  <span>{t(permit)}</span>
                  <i aria-hidden />
                </button>
              ) : (
                <p key={permit} className="gj-line">
                  <span>{t(permit)}</span>
                  <b>{loan[permit] ? t("allowed") : t("notAllowed")}</b>
                </p>
              ),
            )}
          </section>
        ))}
        {owner && left > 0 ? (
          <section className="gj-lend">
            <h3>{t("give")}</h3>
            <label htmlFor={`${id}-player`}>{t("player")}</label>
            <input id={`${id}-player`} className="gj-input" value={name} placeholder={t("placeholder")} maxLength={16} autoComplete="off" spellCheck={false} disabled={locked} onChange={(e) => setName(e.target.value.trim())} />
            <div role="group" aria-label={t("duration")} className="gj-segments">
              <button type="button" aria-pressed={duration === "24h"} disabled={locked} onClick={() => setDuration("24h")}>
                {t("day")}
              </button>
              <button type="button" aria-pressed={duration === "indefinido"} disabled={locked} onClick={() => setDuration("indefinido")}>
                {t("always")}
              </button>
            </div>
          </section>
        ) : null}
      </div>
      {asking ? (
        <GjAsk
          question={question(asking)}
          confirm={asking.action === "lend" ? t("lend") : asking.action === "revoke" ? t("remove") : t("leave")}
          back={td("back")}
          danger={asking.action !== "lend"}
          busy={blocked}
          onBack={() => setAsking(null)}
          onConfirm={() => {
            onSend(asking.action, asking.value, asking.action === "leave" ? undefined : asking.name)
            if (asking.action === "lend") setName("")
            setAsking(null)
          }}
        />
      ) : owner ? (
        <div className="gj-foot">
          {left > 0 ? (
            <GjButton wide disabled={locked || !PLAYER_NAME.test(name)} onClick={() => setAsking({ action: "lend", value: duration, name })}>
              {t("lend")}
            </GjButton>
          ) : null}
          <p>
            {t("left", { count: left, max: MAX_KEYS })} {t("copies")}
          </p>
        </div>
      ) : (
        <div className="gj-foot">
          <GjButton wide tone="danger" disabled={locked} onClick={() => setAsking({ action: "leave", name: "" })}>
            {t("leave")}
          </GjButton>
        </div>
      )}
    </>
  )
}
