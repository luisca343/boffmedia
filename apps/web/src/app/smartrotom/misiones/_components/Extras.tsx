"use client"

import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import { useStarBankStore } from "../../starbank/_stores/useStarBankStore"
import { useBoard } from "../_hooks/useBoard"
import { useReceipts, type Parcel } from "../_hooks/useReceipts"

const BOX = "/smartrotom/misiones/caja"

export function ParcelSign() {
  const { data } = useReceipts()
  const t = useTranslations("misiones.parcels")
  const count = data?.flatMap((r) => r.lineas).filter((p) => p.tipo === "objeto" && p.estado !== "recogido").length
  return count ? (
    <Link className="ms-navb !w-auto shrink-0" href={BOX}>
      {t("count", { count })}
    </Link>
  ) : null
}

export function ParcelText({ parcel, status }: { parcel: Parcel; status?: string }) {
  const t = useTranslations("misiones.parcels")
  const format = useFormatter()
  return (
    <div className="min-w-0 break-words">
      <strong>
        {parcel.nombre}
        {parcel.cantidad > 1 && ` × ${parcel.cantidad}`}
      </strong>
      <p aria-live="polite" aria-atomic="true">
        {status ??
          (parcel.estado === "recogido"
            ? t("collected", { date: format.dateTime(new Date(parcel.fecha), { month: "long", day: "numeric" }) })
            : t(parcel.estado === "pendiente" ? "waiting" : "delivering"))}
      </p>
    </div>
  )
}

export function Extras({ receipt, children }: { receipt?: string; children: React.ReactNode }) {
  const t = useTranslations("misiones.parcels")
  const { data, isError, refetch } = useReceipts()
  const { open } = useBoard()
  const hide = useStarBankStore((s) => s.hideBalances)
  const format = useFormatter()
  const group = data?.find((r) => r.ref === receipt)
  if (!group)
    return (
      <>
        {children}
        {isError && (
          <button className="ms-btn ms-btn-line" onClick={() => void refetch()}>
            {t("retry")}
          </button>
        )}
      </>
    )
  const items = group.lineas.filter((p): p is Parcel => p.tipo === "objeto")
  return (
    <>
      <p>{t("date", { date: format.dateTime(new Date(group.fecha), { month: "long", day: "numeric" }) })}</p>
      {items.map((p, i) => (
        <ParcelText key={i} parcel={p} />
      ))}
      {items.some((p) => p.estado === "pendiente") && (
        <Link className="ms-btn ms-btn-ink min-h-9 self-start" href={BOX} onClick={() => open(null)}>
          {t("go")}
        </Link>
      )}
      {children}
      {group.lineas.map(
        (p, i) =>
          p.tipo === "titulo" && (
            <div key={i}>
              <strong>{p.nombre}</strong>
              <p>{t(p.previo ? "prior" : "owned")}</p>
            </div>
          ),
      )}
      {group.lineas.map(
        (p, i) =>
          p.tipo === "dinero" && (
            <div key={i}>
              <strong>{hide ? "•••••" : format.number(p.cantidad)} ₽</strong>
              <p>{t("paid")}</p>
              <Link href="/smartrotom/starbank" onClick={() => open(null)} className="ms-btn ms-btn-line min-h-9">
                {t("bank")}
              </Link>
            </div>
          ),
      )}
      {group.lineas.some((p) => p.tipo === "revision") && <p>{t("review")}</p>}
    </>
  )
}
