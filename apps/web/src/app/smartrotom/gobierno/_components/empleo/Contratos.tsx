"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { read } from "@/app/smartrotom/trabajos/_components/model"
import { useDispatch } from "@/app/smartrotom/trabajos/_hooks/useDispatch"
import type { CurrentJob } from "@/app/smartrotom/trabajos/_hooks/useJob"
import { contractRows, NEEDS_REASON, pagesOf, readContract, type Contract, type ContractLot, type LotMove, type LotState } from "@/app/smartrotom/trabajos/_utils/contract"
import { moduleOf } from "@/app/smartrotom/trabajos/_utils/job"
import { useCiudadano } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { hrefOf } from "../../_utils/boletinNav"
import { JOB_HREF } from "../../_utils/empleo"
import { AreaField, BackButton, Button, DetailPane, Empty, Facts, Parties, Rows, Skeleton, Split, type IconName, type Party } from "../boletin"
import { LinkButton } from "../sede/LinkButton"
import { useWay } from "./Ofertas"
import { Closed, Said, State, Warning, WorkMap, type StateTone } from "./pieces"
import type { Roads } from "./useRoads"
import { useWords } from "./useWords"

const LOT: Record<LotState, [StateTone, IconName]> = {
  origin: ["no", "clock"],
  bank: ["ojo", "clock"],
  aboard: ["azul", "arrow"],
  wait: ["ojo", "clock"],
  review: ["mal", "warn"],
  return: ["ojo", "back"],
  receive: ["ok", "check"],
  gone: ["ok", "check"],
  paid: ["ok", "check"],
  refunded: ["no", "back"],
}
const whole = (f: { lines?: string[] }) => (f.lines?.length ?? 0) > 0

/** The contracts between players: the open ones and the reader's own, as the server lists them, six to a page. */
export function Contratos({ current, roads, picked, onPick }: { current: CurrentJob; roads: Roads; picked: string | null; onPick: (id: string | null) => void }) {
  const { t, money, site } = useWords()
  const [reading, setReading] = React.useState<string>(read.private)
  const list = useDispatch({ reading, whole })
  if (list.status === "loading") return <Skeleton />
  if (list.status === "offline") return <Closed title={t("offlineTitle")} body={t("offlineBody")} />

  const rows = contractRows(list.frame)
  const pages = pagesOf(list.frame, Number(reading.split(":")[2]))
  const shown = picked ?? rows[0]?.id ?? null
  return (
    <Split
      open={picked !== null}
      listLabel={t("tabs.contratos")}
      header={null}
      list={
        rows.length === 0 ? (
          <Empty title={t("contract.noneTitle")} body={list.status === "lost" ? t("lost") : list.message || t("contract.noneBody")} action={{ label: t("check"), onClick: list.refresh }} />
        ) : (
          <>
            <Rows label={t("tabs.contratos")}>
              {rows.map((row) => (
                <button key={row.id} type="button" className="row em-row2" aria-current={row.id === shown ? "true" : undefined} onClick={() => onPick(row.id)}>
                  <span>
                    <span className="t">{row.from ? t("route", { from: site(row.from), to: site(row.to) }) : row.raw}</span>
                    {row.short ? <span className="s">{t("contract.number", { id: row.short })}</span> : null}
                  </span>
                  {row.amount !== null ? <span className="im">{money(row.amount)}</span> : null}
                </button>
              ))}
            </Rows>
            {pages.previous || pages.next ? (
              <div className="em-pag">
                <Button size="sm" disabled={!pages.previous} onClick={() => setReading(`private:${pages.previous}`)}>
                  {t("previous")}
                </Button>
                <Button size="sm" disabled={!pages.next} onClick={() => setReading(`private:${pages.next}`)}>
                  {t("next")}
                </Button>
              </div>
            ) : null}
          </>
        )
      }
      detail={shown ? <ContractDetail key={shown} id={shown} current={current} roads={roads} onBack={() => onPick(null)} onChange={list.refresh} /> : <main className="det" />}
    />
  )
}

/** Who a number belongs to. The registry knows the name; while it does not, the start of the number stands for it. */
function useParty(role: string, uuid: string | null, you: string): Party | null {
  const { uuid: me } = useGobMe()
  const router = useRouter()
  const person = useCiudadano(uuid && uuid !== me ? uuid : null)
  if (!uuid) return null
  if (uuid === me) return { role, name: you }
  const name = person.data?.username
  return name ? { role, name, onOpen: () => router.push(`${hrefOf("registro")}?id=${encodeURIComponent(uuid)}`) } : { role, name: uuid.slice(0, 8), known: false }
}

type Asking = { cmd: string; move: LotMove; lot: number }

function ContractDetail({ id, current, roads, onBack, onChange }: { id: string; current: CurrentJob; roads: Roads; onBack: () => void; onChange: () => void }) {
  const { t, money, distance, site, cargo } = useWords()
  const router = useRouter()
  const page = useDispatch({ reading: `private:view:${id}`, whole })
  const [asking, setAsking] = React.useState<Asking | null>(null)
  const [reason, setReason] = React.useState("")
  const c = readContract(page.frame)
  const receives = useParty(t("contract.receives"), c?.recipient ?? null, t("contract.you"))
  const carries = useParty(t("contract.carries"), c?.carrier ?? null, t("contract.you"))
  const { route, goal } = useWay(roads, c && { from: c.from, to: c.to, sea: moduleOf(c.module)?.vehicle === "wailord" })
  if (!c) return page.status === "loading" ? <main className="det"><Skeleton /></main> : <DetailPane><BackButton onClick={onBack} label={t("backContracts")} /><Said dispatch={page} /></DetailPane>

  const blocked = page.busy || page.status === "lost"
  const act = async (cmd: string) => {
    const answer = await page.send(cmd)
    setAsking(null)
    setReason("")
    if (answer) onChange()
    return answer
  }
  const accept = async (cmd: string) => {
    const answer = await act(cmd)
    if (readContract(answer)?.carrying) current.hold(id)
  }
  const follow = () => {
    current.hold(id)
    router.push(JOB_HREF)
  }
  const parties = [receives, carries].filter((p) => p !== null)
  const other = current.job && current.job.id !== id ? current.job : null
  return (
    <DetailPane bar={!asking && !c.carrying && !c.accept && !c.cancel ? undefined : <ContractBar contract={c} other={other !== null} blocked={blocked} busy={page.busy} asking={asking} reason={reason} onAccept={accept} onAct={act} onFollow={follow} onStop={() => setAsking(null)} />}>
      <BackButton onClick={onBack} label={t("backContracts")} />
      <Said dispatch={page} />
      {c.accept && other ? (
        <Warning>
          <b>{t("busyTitle")}</b> {t("busyContract")}
        </Warning>
      ) : null}
      <h2 className="h2">{t("route", { from: site(c.from), to: site(c.to) })}</h2>
      <p className="lead mut">{[cargo(c.module), c.phase].filter(Boolean).join(", ")}</p>
      {parties.length > 0 ? <div style={{ marginTop: 16 }}><Parties items={parties} /></div> : null}
      <Facts
        items={[
          { label: t("contract.cols.amount"), value: c.amount === null ? "—" : money(c.amount) },
          { label: t("facts.distance"), value: c.metres === null ? "—" : distance(c.metres) },
          { label: t("facts.until"), value: <Until iso={c.until} /> },
          { label: t("facts.reception"), value: c.locker === null ? "—" : c.locker ? t("contract.locker") : t("contract.inPerson") },
        ]}
      />
      {c.lots.length > 0 ? <LotTable contract={c} blocked={blocked} onAct={(cmd) => void act(cmd)} onAsk={setAsking} /> : null}
      {asking ? (
        <div style={{ marginTop: 16 }}>
          <AreaField label={t(`contract.reason.${asking.move as "dispute" | "pay" | "refund"}`, { lot: asking.lot })} value={reason} onChange={setReason} maxLength={100} />
        </div>
      ) : null}
      {c.settled && c.settled.paid + c.settled.refunded > 0 ? <p className="mut" style={{ marginTop: 14 }}>{t("contract.settled", { paid: money(c.settled.paid), refunded: money(c.settled.refunded), held: money(c.settled.held) })}</p> : null}
      {c.other.map((line) => (
        <p key={line} className="mut" style={{ marginTop: 8 }}>
          {line}
        </p>
      ))}
      {c.lots.length < 4 ? <WorkMap plan={roads?.plan ?? null} route={route} goal={goal} /> : null}
    </DetailPane>
  )
}

function Until({ iso }: { iso: string | null }) {
  const { date } = useWords()
  const time = iso ? Date.parse(iso) : NaN
  return <>{Number.isNaN(time) ? (iso ?? "—") : date(time)}</>
}

function LotTable({ contract, blocked, onAct, onAsk }: { contract: Contract; blocked: boolean; onAct: (cmd: string) => void; onAsk: (asking: Asking) => void }) {
  const { t, money, site } = useWords()
  const state = (lot: ContractLot) =>
    lot.state ? (
      <State tone={LOT[lot.state][0]} icon={LOT[lot.state][1]}>
        {t(`contract.lot.${lot.state}`, { site: site(lot.depot) })}
      </State>
    ) : (
      lot.raw
    )
  return (
    <table className="em-tab" style={{ marginTop: 18 }}>
      <thead>
        <tr>
          <th>{t("contract.cols.lot")}</th>
          <th>{t("contract.cols.content")}</th>
          <th>{t("contract.cols.state")}</th>
          <th>{t("contract.cols.amount")}</th>
        </tr>
      </thead>
      <tbody>
        {contract.lots.map((lot) => {
          const moves = contract.lotMoves.filter((m) => m.lot === lot.index)
          return (
            <tr key={lot.index}>
              <td className="gb-b">{lot.index}</td>
              <td>
                {lot.label}
                {lot.rule ? <small className="mut">{lot.rule}</small> : null}
              </td>
              <td>
                {state(lot)}
                {moves.length > 0 ? (
                  <span className="em-acc">
                    {moves.map((m) => (
                      <Button key={m.cmd} size="sm" disabled={blocked} onClick={() => (NEEDS_REASON.includes(m.move) ? onAsk(m) : onAct(m.cmd))}>
                        {t(`contract.moves.${m.move}`)}
                      </Button>
                    ))}
                  </span>
                ) : null}
              </td>
              <td>{lot.amount === null ? "" : money(lot.amount)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function ContractBar({ contract: c, other, blocked, busy, asking, reason, onAccept, onAct, onFollow, onStop }: { contract: Contract; other: boolean; blocked: boolean; busy: boolean; asking: Asking | null; reason: string; onAccept: (cmd: string) => void; onAct: (cmd: string) => void; onFollow: () => void; onStop: () => void }) {
  const { t, money } = useWords()
  if (asking) {
    return (
      <>
        <Button tone="civ" size="lg" loading={busy} disabled={blocked || reason.trim() === ""} onClick={() => onAct(`${asking.cmd}:${reason.trim()}`)}>
          {t(`contract.moves.${asking.move}`)}
        </Button>
        <Button size="lg" tone="qui" onClick={onStop}>
          {t("contract.stop")}
        </Button>
      </>
    )
  }
  if (c.carrying) {
    return (
      <>
        <Button tone="civ" size="lg" onClick={onFollow}>
          {t("follow")}
        </Button>
        <span className="why">{t("contract.carrying")}</span>
      </>
    )
  }
  if (c.accept && other) {
    return (
      <LinkButton href={JOB_HREF} tone="civ" size="lg">
        {t("seeJob")}
      </LinkButton>
    )
  }
  return (
    <>
      {c.accept ? (
        <Button tone="civ" size="lg" loading={busy} disabled={blocked} onClick={() => onAccept(c.accept!)}>
          {t("contract.accept")}
        </Button>
      ) : null}
      {c.cancel ? (
        <Button size="lg" loading={busy} disabled={blocked} onClick={() => onAct(c.cancel!)}>
          {t("contract.cancel")}
        </Button>
      ) : null}
      <span className="why">{c.cancel ? t("contract.cancelWhy") : t("contract.acceptWhy", { amount: money(c.amount ?? 0) })}</span>
    </>
  )
}
