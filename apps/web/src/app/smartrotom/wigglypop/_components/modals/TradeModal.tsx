"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import type { WpListing } from "../../_types/market.types"
import { userMessageFrom } from "@/services/boffAPI"
import { wpErrorKey } from "../../_utils/errors"
import { usePcMons } from "../../_hooks/usePcMons"
import { useCreateTrade, useListedMonKeys } from "../../_hooks/queries"
import { Button, DividerLabel, EmptyState, Icon, Modal, ModalHead, Skeleton, Slot } from "../ui"
import { MonRow, listingHero } from "./parts"

/**
 * Propose a swap. No money changes hands, which is why this is the only transaction
 * modal with no wallet row and no fee — a trade is settled entirely in Pokémon.
 *
 * You offer one of YOUR real box Pokémon, read live from the game's PC. What travels is its content
 * hash and slot: the server re-reads your PC, refuses a Pokémon that moved or is already listed
 * elsewhere, and keeps the snapshot so the seller sees its IVs, nature and shininess, not just a
 * species name. The ones the seller asked for are listed first and marked.
 */
export function TradeModal({ listing: L, onClose }: { listing: WpListing; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const { mons, isLoading, error } = usePcMons()
  const create = useCreateTrade()
  const [picked, setPicked] = useState<string | null>(null)
  // A Pokémon already up for sale cannot be offered (the server refuses it): left out of the grid.
  const listedKeys = useListedMonKeys()

  const mon = listingHero(L)
  const wanted = useMemo(() => new Set((L.wants ?? []).map((w) => w.trim().toLowerCase())), [L.wants])
  const isWanted = (m: { name: string; species: string }) =>
    wanted.has(m.name.trim().toLowerCase()) || wanted.has(m.species.trim().toLowerCase())
  const ordered = useMemo(
    () => mons.filter((m) => !listedKeys.has(m.pokemonKey)).sort((a, b) => Number(isWanted(b)) - Number(isWanted(a))),
    [mons, wanted, listedKeys],
  )
  const hasWanted = ordered.some(isWanted)
  const chosen = mons.find((m) => m.pokemonKey === picked) ?? null

  const send = () => {
    if (!chosen) return
    create.mutate(
      { listingId: L.id, pokemonKey: chosen.pokemonKey, box: chosen.box, index: chosen.index },
      { onSuccess: onClose },
    )
  }
  const sending = create.isPending

  return (
    <Modal label={t("common.proposeTrade")} onClose={onClose} className="w-[min(37.5rem,94vw)]">
      <ModalHead
        title={t("common.proposeTrade")}
        sub={
          L.wants?.length
            ? t("modal.trade.sellerWants", { seller: L.seller.username, wants: L.wants.join(", ") })
            : t("modal.trade.sellerOpenToAny", { seller: L.seller.username })
        }
        onClose={onClose}
      />
      <div className="p-5">
        {mon && <MonRow mon={mon} />}

        <DividerLabel className="my-4">{t("modal.trade.yourOffer")}</DividerLabel>

        {error ? (
          <EmptyState icon="alert" title={t("common.pcReadErrorTitle")} body={userMessageFrom(error, t("common.retryFallback"))} />
        ) : isLoading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square rounded-wp-sm" />
            ))}
          </div>
        ) : mons.length === 0 ? (
          <EmptyState
            icon="package"
            title={t("common.emptyPcTitle")}
            body={t("modal.trade.emptyPcBody")}
          />
        ) : (
          <div className="wp-scroll grid max-h-[15rem] grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-2 overflow-y-auto pr-1">
            {ordered.map((m) => (
              <Slot
                key={`${m.box}:${m.index}`}
                mon={m}
                selected={picked === m.pokemonKey}
                className={isWanted(m) && picked !== m.pokemonKey ? "border-wp-money" : undefined}
                onClick={() => {
                  create.reset()
                  setPicked(m.pokemonKey)
                }}
              />
            ))}
          </div>
        )}

        {hasWanted && (
          <p className="mt-2 text-[13px] font-bold text-wp-money">{t("modal.trade.wantedHint")}</p>
        )}

        {chosen && (
          <div className="wp-note mt-3">
            <Icon name="swap" size={18} className="wp-i" />
            <span>
              <b>{chosen.name}</b> · {t("modal.trade.pickSummary", { level: chosen.level, iv: Math.round(chosen.ivPct), nature: chosen.nature })}
            </span>
          </div>
        )}

        {create.isError && (
          <div className="wp-note wp-bad mt-3" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <span>{t(wpErrorKey(create.error))}</span>
          </div>
        )}

        <Button
          variant="accent"
          size="lg"
          className="mt-4 w-full"
          disabled={!chosen || sending}
          onClick={send}
        >
          <Icon name="swap" size={16} />
          {!chosen
            ? t("modal.trade.pickPokemon")
            : sending
              ? t("common.sending")
              : t("modal.trade.proposeButton", { chosen: chosen.name, mon: mon?.name ?? t("modal.trade.thisPokemonFallback") })}
        </Button>
      </div>
    </Modal>
  )
}
