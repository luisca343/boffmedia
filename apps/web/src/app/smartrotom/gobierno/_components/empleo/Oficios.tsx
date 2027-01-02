"use client"

import { useOficios } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Oficio } from "../../_types"
import { Button } from "../boletin"
import { SideView, State } from "./pieces"
import { useWords } from "./useWords"

/** The trades of Teras: `id` as the Gobierno grants them, and the vehicle each one works with. */
const TRADES = [
  { key: "gruista", id: "WINGULL2_GRUISTA", vehicle: "dailix" },
  { key: "conductor", id: "WINGULL2_CONDUCTOR_AUTOBUS", vehicle: "ponchu" },
  { key: "mecanico", id: "WINGULL2_MECANICO", vehicle: "luxon" },
] as const

/** What each trade is for. Only the office can read who holds them, so the rest are told where to ask. */
export function Oficios({ onTurnos }: { onTurnos: (() => void) | null }) {
  const { rank } = useGobMe()
  return rank >= 1 ? <Mine onTurnos={onTurnos} /> : <List trades={null} onTurnos={onTurnos} />
}

function Mine({ onTurnos }: { onTurnos: (() => void) | null }) {
  return <List trades={useOficios().data ?? null} onTurnos={onTurnos} />
}

function List({ trades, onTurnos }: { trades: Oficio[] | null; onTurnos: (() => void) | null }) {
  const { t } = useWords()
  const { uuid } = useGobMe()
  return (
    <div className="page scroll">
      <div className="em-ofi">
        {TRADES.map(({ key, id, vehicle }) => {
          const trade = trades?.find((o) => o.id === id)
          const has = trade?.holders.some((h) => h.uuid === uuid && h.applied)
          return (
            <article key={key} className="em-of">
              <SideView model={vehicle} width={180} height={80} />
              <div>
                <h2 className="h2">{t(`trades.${key}.name`)}</h2>
                <p>{t(`trades.${key}.body`)}</p>
              </div>
              <div className="der">
                {trade ? has ? <State tone="ok" icon="check">{t("trades.yes")}</State> : <State tone="no" icon="close">{t("trades.no")}</State> : null}
                {key === "conductor" && onTurnos ? (
                  <Button size="sm" onClick={onTurnos}>
                    {t("trades.shifts")}
                  </Button>
                ) : null}
              </div>
            </article>
          )
        })}
        <p className="mut em-nota">{t("trades.note")}</p>
      </div>
    </div>
  )
}
