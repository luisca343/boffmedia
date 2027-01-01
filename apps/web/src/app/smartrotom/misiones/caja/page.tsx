"use client"

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { darCaja, getMcUserData } from "@/services/mcef/mcefApi"
import { useReceipts } from "../_hooks/useReceipts"
import { useBoard } from "../_hooks/useBoard"
import { readDelivery } from "../_utils/delivery"
import { BoardSign } from "../_components/BoardSign"
import { BoardMemo } from "../_components/BoardStatus"
import { ParcelText } from "../_components/Extras"

export default function MissionBox() {
  const { uuid } = useReceipts()
  return <Contents key={uuid ?? ""} />
}

function Contents() {
  const t = useTranslations("misiones.parcels")
  const { data, isLoading, isError, refetch, uuid } = useReceipts()
  const { quests } = useBoard()
  const game = useIsMinecraft()
  const lock = useRef(false)
  const [busy, setBusy] = useState<number>()
  const [message, setMessage] = useState<"delay" | "failed" | "update" | "done">()
  async function collect(id: number) {
    if (!game || !uuid || lock.current) return
    lock.current = true
    setBusy(id)
    setMessage(undefined)
    try {
      const current = (await getMcUserData()).data
      if (current?.uuid?.toLowerCase() !== uuid.toLowerCase() || current?.cajaProtocol !== "source" || current.missionParcelVersion !== 1) {
        setMessage("update")
        return
      }
      const result = await darCaja("misiones", [id])
      const ok = !result.error && result.data?.status === "ok" && result.data?.objetos === 1
      const fresh = await refetch()
      const row = list.find(r => r.p.estado === "pendiente" && r.p.id === id)
      const now = fresh.data?.find(r => r.ref === row?.ref)?.lineas[row?.idx ?? -1]
      setMessage(now?.tipo === "objeto" && now.estado === "recogido" ? "done" : ok ? "delay" : "failed")
    } catch {
      setMessage("failed")
      void refetch()
    } finally {
      lock.current = false
      setBusy(undefined)
    }
  }
  const list = (data ?? []).flatMap(({ref, lineas}) => lineas.flatMap((p,idx) => p.tipo === "objeto" ? [{ref,idx,p}] : []))
  const retry = { label: t("retry"), onClick: () => void refetch() }
  return <>
    <BoardSign title={t("title")} />
    {isError ? <BoardMemo role="alert" action={retry}>{t("error")}</BoardMemo>
      : !uuid || isLoading ? <BoardMemo role="status">{t(uuid ? "loading" : "login")}</BoardMemo>
      : !list.length ? <BoardMemo>{t("empty")}</BoardMemo> : <>
        {!game && <BoardMemo>{t("browser")}</BoardMemo>}
        {message && <BoardMemo role="status" action={message === "done" ? undefined : retry}>{t(message)}</BoardMemo>}
        <ul className="flex flex-col gap-3">
          {list.map(({ ref, idx, p }) => {
            const quest = quests.find(q => {
              const d = readDelivery(q.entrega)
              return d?.estado === "confirmada" && d.ref === ref
            })
            const id = p.estado === "pendiente" ? p.id : undefined
            return <li key={ref + idx} className="ms-pp ms-papel-viejo max-w-[34rem]">
              <div className="ms-pp-b gap-2">
                <p className="ms-eti">{quest ? t("from", { name: quest.name }) : t("mission")}</p>
                <ParcelText parcel={p} />
                {game && id !== undefined && <button type="button" className="ms-btn ms-btn-ink min-h-9 self-start"
                  aria-disabled={busy !== undefined} aria-busy={busy === id} onClick={() => void collect(id)}>
                  {t(busy === id ? "sending" : "collect")}
                </button>}
              </div>
            </li>
          })}
        </ul>
      </>}
  </>
}
