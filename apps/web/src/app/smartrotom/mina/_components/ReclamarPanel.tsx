"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { useQueryClient } from "@tanstack/react-query"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { MinaService } from "@/services/api/smartrotom/minaService"
import { darCaja, darCajaLegacy, getMcUserData } from "@/services/mcef/mcefApi"
import { minaKeys, useMinaAccount, useMinaRewards, useMinaUnclaimed } from "../_hooks/queries"
import { useStartRound } from "../_hooks/useRound"
import { claimList } from "../_utils/panels"
import type { MinaRarity } from "../_utils/rarity"
import { rarityOf } from "../_utils/rarity"
import { ItemIcon } from "./ItemIcon"
import { PanelBlock, PanelError, PanelGate, PanelLoading, PanelShell } from "./PanelShell"

type ClaimState = "idle" | "busy" | "error" | "done"

const EMPTY_ICON = "M4 9h16v11H4zM4 9l3-5h10l3 5M10 13h4"
const DONE_ICON = "M4 12l6 6L20 6"

const RARITY_CLASS: Record<MinaRarity, string> = {
  common: "mn-rar c",
  uncommon: "mn-rar u",
  rare: "mn-rar r",
  epic: "mn-rar e",
  legendary: "mn-rar l",
}

/** Everything the player has banked and not yet collected, and the button that delivers it as a box. */
export function ReclamarPanel() {
  const t = useTranslations("mina")
  const fmt = useFormat()
  const qc = useQueryClient()
  const account = useMinaAccount()
  const unclaimed = useMinaUnclaimed()
  const rewards = useMinaRewards()
  const inMinecraft = useIsMinecraft()
  const startRound = useStartRound()
  const [claim, setClaim] = useState<ClaimState>("idle")

  const list = useMemo(() => claimList(unclaimed.data, rewards.data), [unclaimed.data, rewards.data])

  /**
   * The jar asks the backend what this player is owed and grants that. The page never names an
   * item, so it does not spend anything itself either. Zero granted resolves to null.
   */
  async function claimServerGranted() {
    const result = await darCaja("mine")
    if (result.error) return result
    // Zero is a success at the transport level but not a claim.
    if (!result.data?.objetos) return null
    return result
  }

  /**
   * 1.16.5: the page spends, then tells the jar what to grant. Grant strictly from what the server
   * says THIS call claimed — granting from the list would re-grant on every extra submit, because
   * the claim succeeds even when it took nothing.
   */
  async function claimLegacy(uuid: string) {
    const { claimedItems } = await MinaService.claimRewards({ uuid })
    if (!claimedItems?.length) return null
    const objetosMC = claimedItems.map((item) => ({ id: item.itemId, cantidad: item.amount ?? 1 }))
    return await darCajaLegacy(objetosMC)
  }

  async function claimAll() {
    const uuid = account.uuid
    if (!uuid || claim === "busy" || !inMinecraft || list.total === 0) return
    setClaim("busy")
    try {
      const mc = await getMcUserData()
      const result = mc.data?.cajaProtocol === "source" ? await claimServerGranted() : await claimLegacy(uuid)

      if (!result) {
        // Nothing was owed after all: the list is empty now.
        qc.setQueryData(minaKeys.unclaimed(uuid), [])
        setClaim("idle")
        return
      }
      if (result.error) {
        setClaim("error")
        return
      }
      qc.setQueryData(minaKeys.unclaimed(uuid), [])
      setClaim("done")
    } catch {
      setClaim("error")
    }
  }

  const playAction = (label: string) => (
    <button type="button" className="mn-btn pri" disabled={startRound.blocked !== null} onClick={() => startRound.start()}>
      {label}
    </button>
  )

  let summary = t("reclamar.summary.loading")
  let body: React.ReactNode
  let footer: React.ReactNode

  if (account.state === "signedOut" || account.state === "unlinked") {
    body = <PanelGate kind={account.state} />
  } else if (account.state === "loading" || unclaimed.isPending || rewards.isPending) {
    body = <PanelLoading />
  } else if (unclaimed.isError || rewards.isError) {
    body = (
      <PanelError
        onRetry={() => {
          if (unclaimed.isError) void unclaimed.refetch()
          if (rewards.isError) void rewards.refetch()
        }}
      />
    )
  } else if (claim === "done") {
    summary = t("reclamar.summary.done")
    body = <PanelBlock status ok icon={DONE_ICON} title={t("reclamar.done.title")} text={t("reclamar.done.text")} action={playAction(t("reclamar.done.cta"))} />
  } else if (list.total === 0) {
    summary = t("reclamar.summary.empty")
    body = <PanelBlock icon={EMPTY_ICON} title={t("reclamar.empty.title")} text={t("reclamar.empty.text")} action={playAction(t("reclamar.empty.cta"))} />
  } else {
    summary = t("reclamar.summary.pending", { count: list.total })
    body = (
      <>
        {claim === "error" ? (
          <div className="mn-note bad" role="alert">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />
            </svg>
            <span className="mn-note-t">
              <b>{t("reclamar.error.title")}</b>
              <span>{t("reclamar.error.text")}</span>
            </span>
          </div>
        ) : null}
        <ul className="mn-citems">
          {list.lines.map((line) => (
            <li key={line.itemId} className="mn-citem">
              <ItemIcon itemId={line.itemId} name={line.name} alt="" />
              <span className="mn-citem-t">
                <b>{line.name}</b>
                <span className="mn-citem-tags">
                  <span className="mn-tag">{line.type}</span>
                  <span className={RARITY_CLASS[rarityOf(line.value)]}>{t(`rarity.${rarityOf(line.value)}`)}</span>
                </span>
              </span>
              <span className="mn-qty">×{fmt.number(line.qty)}</span>
            </li>
          ))}
        </ul>
      </>
    )
    footer = (
      <div className="mn-claimbar">
        <div className="mn-claim-info">
          <b>{t("reclamar.line", { items: list.distinct, boxes: list.boxes })}</b>
          <span>{inMinecraft ? t("reclamar.sub.inGame") : t("reclamar.sub.outside")}</span>
        </div>
        <button
          type="button"
          className={claim === "busy" ? "mn-btn pri busy" : "mn-btn pri"}
          disabled={claim === "busy" || !inMinecraft}
          onClick={() => void claimAll()}
        >
          {claim === "busy" ? t("reclamar.button.claiming") : claim === "error" ? t("reclamar.button.retry") : t("reclamar.button.claim")}
        </button>
      </div>
    )
  }

  return (
    <PanelShell panel="reclamar" summary={summary} footer={footer}>
      {body}
    </PanelShell>
  )
}
