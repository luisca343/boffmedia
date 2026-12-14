"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { useAccount, useCatalogue, useCollect, useJarCanDeliver, useWardrobe } from "../_hooks/queries"
import { useDateLabel } from "../_hooks/useFormat"
import { GarmentStill } from "../_components/GarmentCard"
import { EmptyState, SkeletonGrid } from "../_components/states"
import { PbIcon } from "../_components/ui/PbIcon"

/** Recogida: what the player owns and has not yet collected in the game. */
export default function RecogidaPage() {
  const t = useTranslations("pullbewear")
  const account = useAccount()
  const inGame = useIsMinecraft()
  const jar = useJarCanDeliver()
  const catalogue = useCatalogue()
  const wardrobe = useWardrobe()
  const collect = useCollect()
  const dateLabel = useDateLabel()
  /** The ids being collected right now, so a row says «Recogiendo…» and «Recoger todo» covers them all. */
  const [busy, setBusy] = useState<number[]>([])
  const [failed, setFailed] = useState(false)

  const rows = useMemo(() => {
    const byId = new Map((catalogue.data?.garments ?? []).map((g) => [g.id, g]))
    return (wardrobe.data ?? [])
      .filter((i) => i.state === "pending")
      .map((item) => ({ item, garment: byId.get(item.garmentId) }))
      .filter((r): r is { item: typeof r.item; garment: NonNullable<typeof r.garment> } => r.garment != null)
  }, [catalogue.data, wardrobe.data])

  const collectIds = (ids: number[]) => {
    if (collect.isPending || ids.length === 0) return
    setFailed(false)
    setBusy(ids)
    collect.mutate(ids, {
      onSuccess: () => toast(t("recogida.delivered"), "success", 4200),
      onError: () => setFailed(true),
      onSettled: () => setBusy([]),
    })
  }

  const allIds = rows.map((r) => r.item.inventoryId).filter((id): id is number => id != null)
  const canCollect = inGame && jar === true && account.state === "ready" && !account.offline

  // Outside the game the list still shows and the banner above is the reason. In the game, a jar that
  // cannot deliver skins says so and sends nothing.
  const why = !inGame
    ? null
    : jar === null
      ? { text: t("recogida.checking") }
      : jar === false
        ? { text: t("recogida.updateJar") }
        : null

  if (account.state === "signedOut" || account.state === "unlinked") {
    return (
      <div className="pb-scroll">
        <div className="pb-head">
          <h1 className="pb-h1">{t("recogida.title")}</h1>
        </div>
        {account.state === "signedOut" ? (
          <EmptyState title={t("states.signedOut.title")} text={t("states.signedOut.text")}>
            <button type="button" className="pb-btn pri" onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}>
              {t("states.signedOut.cta")}
            </button>
          </EmptyState>
        ) : (
          <EmptyState title={t("states.unlinked.title")} text={t("states.unlinked.text")} />
        )}
      </div>
    )
  }

  return (
    <div className="pb-scroll">
      <div className="pb-head">
        <h1 className="pb-h1">{t("recogida.title")}</h1>
        <p>{t("recogida.text")}</p>
      </div>

      {!inGame ? (
        <div className="pb-banner soft" role="status">
          <PbIcon name="recogida" />
          <span>
            <b>{t("recogida.outside.title")}</b> {t("recogida.outside.text")}
          </span>
        </div>
      ) : null}

      {account.state === "loading" || wardrobe.isPending || catalogue.isPending ? (
        <SkeletonGrid count={3} />
      ) : wardrobe.isError || catalogue.isError ? (
        <EmptyState alert title={t("states.error.title")} text={t("states.error.text")}>
          <button
            type="button"
            className="pb-btn pri"
            onClick={() => {
              void catalogue.refetch()
              void wardrobe.refetch()
            }}
          >
            {t("states.error.retry")}
          </button>
        </EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState title={t("recogida.empty.title")} text={t("recogida.empty.text")}>
          <Link href="/smartrotom/pullbewear" className="pb-btn pri">
            {t("recogida.empty.cta")}
          </Link>
        </EmptyState>
      ) : (
        <div className="pb-rec">
          <ul className="pb-rec-l pb-list">
            {rows.map(({ item, garment }) => {
              const rowBusy = item.inventoryId != null && busy.includes(item.inventoryId)
              return (
                <li key={garment.id} className="pb-li">
                  <span className="pb-thumb">
                    <GarmentStill garment={garment} />
                  </span>
                  <div className="pb-li-t">
                    <b>{garment.name}</b>
                    <small>
                      {t(`tienda.slots.${garment.slot}`)} · {dateLabel(item.createdAt)}
                      {item.origin === "regalo" ? ` · ${item.giverName ? t("gift.from", { name: item.giverName }) : t("gift.fromUnknown")}` : ""}
                    </small>
                    {item.origin === "regalo" && item.note ? <p className="pb-quote">«{item.note}»</p> : null}
                  </div>
                  {canCollect && item.inventoryId != null ? (
                    <button type="button" className="pb-btn sm" disabled={collect.isPending} onClick={() => collectIds([item.inventoryId!])}>
                      {rowBusy ? <i className="pb-spinr" aria-hidden="true" /> : null}
                      {rowBusy ? t("recogida.collecting") : t("recogida.collect")}
                    </button>
                  ) : (
                    <span className="pb-st wait">{t("recogida.wait")}</span>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="pb-rec-r">
            <h2 className="pb-h2">{t("recogida.how")}</h2>
            <ol className="pb-steps">
              <li>{t("recogida.steps.1")}</li>
              <li>{t("recogida.steps.2")}</li>
              <li>{t("recogida.steps.3")}</li>
            </ol>
            {failed ? (
              <span className="pb-why" role="alert">
                {t("recogida.failed")}
              </span>
            ) : null}
            {why ? (
              <span className="pb-dim" role="status" style={{ fontSize: 13 }}>
                {why.text}
              </span>
            ) : null}
            {inGame ? (
              <button type="button" className="pb-btn pri" disabled={!canCollect || collect.isPending || allIds.length === 0} onClick={() => collectIds(allIds)}>
                {collect.isPending ? <i className="pb-spinr" aria-hidden="true" /> : null}
                {collect.isPending ? t("recogida.collecting") : t("recogida.collectAll")}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
