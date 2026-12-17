"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Facts, SelectField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { HighwaySign } from "../../../admin/HighwaySign"
import type { Asset, AssetState, Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { ASSET_STATES } from "@/app/smartrotom/gobierno/_types/viaria"
import { assetsAtSpot, blocksFromA } from "@/app/smartrotom/gobierno/_utils/viaria/assets"
import { openIssueForAsset } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import { cartelDirection } from "@/app/smartrotom/gobierno/_utils/viaria/signs"

export interface AssetFileProps {
  net: Network
  asset: Asset
  onSelectAsset: (assetId: string) => void
  /** Returns a message when refused, null when applied. */
  onChangeState?: (assetId: string, state: AssetState) => string | null | Promise<string | null>
  onWithdraw?: (assetId: string) => string | null | Promise<string | null>
  onOpenPart?: (assetId: string, issueId: string | null) => void
  onOpenSign?: (signId: string) => void
}

/**
 * The file of one inventory item: its kind, road, position from A, direction, state and sign. Changing the
 * state and withdrawing the item are separate, explicit steps. Withdrawal keeps the item and its blocks.
 */
export function AssetFile({ net, asset, onSelectAsset, onChangeState, onWithdraw, onOpenPart, onOpenSign }: AssetFileProps) {
  const t = useTranslations("boletin.viaria.inventario")
  const [next, setNext] = useState<AssetState>(asset.state === "removed" ? "operational" : asset.state)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seg = net.segments.find((s) => s.id === asset.segmentId)
  const road = seg ? net.roads.find((r) => r.id === seg.roadId) : undefined
  const from = net.nodes.find((n) => n.id === seg?.from)
  const to = net.nodes.find((n) => n.id === seg?.to)
  const sign = asset.signId ? net.signs.find((s) => s.id === asset.signId) : undefined
  const openPart = openIssueForAsset(net, asset.id)
  const spot = seg ? assetsAtSpot(net, asset) : []
  const withdrawn = asset.state === "removed"

  // The number the plan and the selector print: the item's place in the inventory, not its internal id.
  const ordinal = String(net.assets.indexOf(asset) + 1).padStart(2, "0")
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="kick" style={{ margin: 0 }}>
          {t("fileKicker", { id: ordinal })}
        </p>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>
          {t(`kind.${asset.kind}`)}
        </h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>
          {road ? `${road.code} · ` : ""}
          {from?.name ?? "—"} – {to?.name ?? "—"}
        </p>
      </div>
      {withdrawn && <p className="mut" style={{ margin: 0 }}>{t("withdrawnNote")}</p>}
      <Facts
        items={[
          { label: t("state"), value: t(`assetState.${asset.state}`) },
          { label: t("position"), value: seg ? `${blocksFromA(seg.length, asset.at)} bq` : "—" },
          { label: t("direction"), value: t(`facing.${asset.facing}`) },
        ]}
      />
      {asset.kind === "speedLimit" && road?.requestedSpeed != null && <p style={{ margin: 0, fontWeight: 700 }}>{t("limitValue", { value: road.requestedSpeed })}</p>}

      <div>
        {sign ? (
          <div className="flex flex-col gap-3">
            <div className="flex justify-center overflow-hidden" style={{ background: "var(--g)", padding: "16px 8px" }} aria-label={t("signPreview", { name: sign.name })} role="img">
              <HighwaySign
                type="autopista"
                highway={sign.roadCode}
                destinations={sign.rows.map((r) => ({ dest: r.destination, dist: r.distance, dir: cartelDirection(r.direction) }))}
                unit={t("unit")}
                width={300}
              />
            </div>
            {onOpenSign && (
              <Button size="sm" onClick={() => onOpenSign(sign.id)}>
                {t("openSign", { name: sign.name })}
              </Button>
            )}
          </div>
        ) : asset.signId ? (
          <Why icon="warn">{t("brokenSign")}</Why>
        ) : (
          <p className="mut" style={{ margin: 0 }}>{t("noSign")}</p>
        )}
      </div>

      {spot.length > 1 && (
        <div>
          <h3 className="h3" style={{ fontSize: 22, margin: "0 0 6px" }}>
            {t("spot")}
          </h3>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {spot.map((a) => (
              <li key={a.id}>
                <button type="button" className="line" style={{ display: "flex", width: "100%", justifyContent: "space-between", padding: "8px 0" }} aria-pressed={a.id === asset.id} onClick={() => onSelectAsset(a.id)}>
                  <span>{t(`kind.${a.kind}`)}</span>
                  <span className="mono">{t(`assetState.${a.state}`)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {onOpenPart && !withdrawn && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => onOpenPart(asset.id, openPart?.id ?? null)}>
            {openPart ? t("viewPart") : t("openPart")}
          </Button>
          {!openPart && <span className="mut" style={{ fontSize: 12 }}>{t("openPartHint")}</span>}
        </div>
      )}

      {onChangeState && !withdrawn && (
        <div data-section="state" className="flex flex-col gap-3" style={{ borderTop: "1px solid var(--h)", paddingTop: 14 }}>
          <div className="flex flex-wrap items-end gap-3">
            <div style={{ flex: "1 1 180px" }}>
              <SelectField
                label={t("changeState")}
                value={next}
                onChange={(v) => setNext(v as AssetState)}
                options={ASSET_STATES.filter((s) => s !== "removed").map((s) => ({ value: s, label: t(`assetState.${s}`) }))}
              />
            </div>
            <Button
              tone="pri"
              disabled={next === asset.state}
              onClick={() => void Promise.resolve(onChangeState(asset.id, next)).then((e) => setError(e))}
            >
              {t("apply")}
            </Button>
          </div>
          {(next === "damaged" || next === "missing") && <p className="mut" style={{ margin: 0, fontSize: 12 }}>{t("reportHint")}</p>}
          {error && (
            <p role="alert" style={{ margin: 0, color: "var(--bad)" }}>
              {error}
            </p>
          )}
        </div>
      )}

      {onWithdraw && !withdrawn && (
        <div className="flex flex-col gap-2" style={{ borderTop: "1px solid var(--h)", paddingTop: 14 }}>
          {!confirming ? (
            <Button tone="dan" size="sm" onClick={() => setConfirming(true)}>
              {t("withdraw")}
            </Button>
          ) : (
            <>
              <p className="mut" style={{ margin: 0 }}>{t("withdrawNote")}</p>
              <div className="hstack" style={{ gap: 8 }}>
                <Button size="sm" onClick={() => setConfirming(false)}>
                  {t("cancel")}
                </Button>
                <Button size="sm" tone="dan" onClick={() => void Promise.resolve(onWithdraw(asset.id)).then((e) => setError(e))}>
                  {t("confirmWithdraw")}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
