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
import { parcelState } from "../_utils/parcel"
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
  const [busy, setBusy] = useState<string>()
  const [handed, setHanded] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState<"failed" | "update">()
  async function collect(id: number, ref: string, idx: number) {
    if (!game || !uuid || lock.current) return
    lock.current = true
    const key = ref + idx
    setBusy(key)
    setMessage(undefined)
    try {
      const current = (await getMcUserData()).data
      if (
        current?.uuid?.toLowerCase() !== uuid.toLowerCase() ||
        current?.cajaProtocol !== "source" ||
        current.missionParcelVersion !== 1
      ) {
        setMessage("update")
        return
      }
      const result = await darCaja("misiones", [id])
      const ok = !result.error && result.data?.status === "ok" && result.data?.objetos === 1
      if (!ok) {
        setMessage("failed")
        await refetch()
        return
      }
      setHanded((prev) => new Set(prev).add(key))
      const start = Date.now()
      const fresh = await refetch()
      const now = fresh.data?.find((r) => r.ref === ref)?.lineas[idx]
      if (now?.tipo !== "objeto" || now.estado !== "recogido") {
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, 3000 - (Date.now() - start))))
        await refetch()
      }
    } catch {
      setMessage("failed")
      void refetch()
    } finally {
      lock.current = false
      setBusy(undefined)
    }
  }
  const list = (data ?? []).flatMap(({ ref, lineas }) =>
    lineas.flatMap((p, idx) => (p.tipo === "objeto" ? [{ ref, idx, p }] : [])),
  )
  const retry = { label: t("retry"), onClick: () => void refetch() }
  return (
    <>
      <BoardSign title={t("title")} />
      {isError ? (
        <BoardMemo role="alert" action={retry}>
          {t("error")}
        </BoardMemo>
      ) : !uuid || isLoading ? (
        <BoardMemo role="status">{t(uuid ? "loading" : "login")}</BoardMemo>
      ) : !list.length ? (
        <BoardMemo>{t("empty")}</BoardMemo>
      ) : (
        <>
          {!game && <BoardMemo>{t("browser")}</BoardMemo>}
          {message && (
            <BoardMemo role="status" action={retry}>
              {t(message)}
            </BoardMemo>
          )}
          <ul className="flex flex-col gap-3">
            {list.map(({ ref, idx, p }) => {
              const quest = quests.find((q) => {
                const d = readDelivery(q.entrega)
                return d?.estado === "confirmada" && d.ref === ref
              })
              const id = p.estado === "pendiente" ? p.id : undefined
              const key = ref + idx
              const state = parcelState(p.estado, handed.has(key), busy === key)
              const status =
                state === "delay" || state === "sending"
                  ? t(state)
                  : state === "finish"
                    ? t("record")
                    : state === "done" && handed.has(key)
                      ? t("done", { name: p.nombre })
                      : undefined
              return (
                <li key={key} className="ms-pp ms-papel-viejo max-w-[34rem]">
                  <div className="ms-pp-b gap-2">
                    <p className="ms-eti">{quest ? t("from", { name: quest.name }) : t("mission")}</p>
                    <ParcelText parcel={p} status={status} />
                    {game && (id !== undefined || state === "sending") && (
                      <button
                        type="button"
                        className="ms-btn ms-btn-ink min-h-9 self-start"
                        aria-disabled={busy !== undefined}
                        aria-busy={busy === key}
                        onClick={() => {
                          if (id !== undefined) void collect(id, ref, idx)
                        }}
                      >
                        {t(state === "sending" || state === "finish" ? state : "collect")}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
