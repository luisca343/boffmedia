"use client"

import { useCallback, useMemo } from "react"
import { useTranslations } from "next-intl"
import { useMons } from "../_hooks/queries"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon, SlotLoc } from "../_types/pc.types"
import { PARTY_SIZE } from "../_utils/constants"
import { TeamRow } from "./TeamRow"
import { Button, Icon } from "./ui"

export interface DockProps {
  onMove: (from: SlotLoc, to: SlotLoc) => void
  /** locIds the filters dim (party tiles that do not match). */
  dimmed?: ReadonlySet<string>
}

/**
 * The six party tiles under the box. The party is the one place a move can be refused
 * by the game (a battle holds it), so this is also where that state is explained.
 */
export function Dock({ onMove, dimmed }: DockProps) {
  const t = useTranslations("pc")
  const { mons, partyError, refetchParty } = useMons()
  const hand = usePcUi((s) => s.hand)
  const flash = usePcUi((s) => s.flash)
  const partyLock = usePcUi((s) => s.partyLock)
  const setPartyLock = usePcUi((s) => s.setPartyLock)

  const party = useMemo(() => {
    const slots: (Mon | null)[] = Array.from({ length: PARTY_SIZE }, () => null)
    for (const m of mons) {
      if (m.loc.kind !== "party" || m.loc.index < 0 || m.loc.index >= PARTY_SIZE) continue
      slots[m.loc.index] = m
    }
    return slots
  }, [mons])

  const filled = party.filter(Boolean).length
  const handId = hand ? locId(hand) : null
  const rangeIds = useCallback(
    () => party.flatMap((m, i) => (m ? [locId({ kind: "party", index: i })] : [])),
    [party],
  )

  const reread = () => {
    setPartyLock(false)
    refetchParty()
  }

  return (
    <div className="flex-none px-3.5 pb-3 pt-1.5 pcq-999:pcig:px-1.5 pcq-999:pcig:pb-1">
      <section
        aria-label={t("dock.aria")}
        className={`pc-glass relative rounded-[14px] px-2 pb-2 pt-3 pcq-699:p-1.5 ${partyError ? "!border-dashed !border-pc-bad/50" : ""}`}
      >
        <span className="absolute -top-2 left-3 bg-pc-bg px-1.5 text-xs font-semibold leading-4 text-pc-fg-subtle">
          {t("dock.title", { count: filled })}
        </span>

        {partyError ? (
          <div role="status" className="flex items-center gap-2.5 px-1.5 py-1 text-pc-bad">
            <Icon name="wifiOff" size={18} className="flex-none" />
            <div className="min-w-0 flex-1 text-[0.8125rem]">
              <b className="font-semibold">{t("dock.unavailableTitle")}</b>
              <span className="text-pc-fg-muted"> {t("dock.unavailableBody")}</span>
            </div>
            <Button variant="neutral" size="sm" onClick={reread}>
              {t("dock.reread")}
            </Button>
          </div>
        ) : (
          <>
            <div role="group" aria-label={t("dock.aria")} className="grid grid-cols-6 gap-1.5">
              {party.map((mon, i) => {
                const id = locId({ kind: "party", index: i })
                return (
                  <TeamRow
                    key={i}
                    mon={mon}
                    index={i}
                    locked={partyLock}
                    hand={handId === id}
                    target={hand != null && handId !== id}
                    flash={flash.includes(id)}
                    dim={dimmed?.has(id) ?? false}
                    onMove={onMove}
                    rangeIds={rangeIds}
                  />
                )
              })}
            </div>
            {partyLock && (
              <div role="status" className="mt-2 flex items-center gap-2.5 px-1.5 text-[0.8125rem]">
                <Icon name="info" size={16} className="flex-none text-pc-warn" />
                <div className="min-w-0 flex-1">
                  <b className="font-semibold text-pc-fg">{t("dock.lockedTitle")}</b>
                  <span className="text-pc-fg-muted"> {t("dock.lockedBody")}</span>
                </div>
                <Button variant="neutral" size="sm" onClick={reread}>
                  {t("dock.reread")}
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
