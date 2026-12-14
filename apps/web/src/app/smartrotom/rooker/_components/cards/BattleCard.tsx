"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Avatar, Icon } from "../ui"
import { useFormat } from "../../_hooks/useFormat"
import type { RookerAuthor, RookerBattle } from "../../_types"

/**
 * A battle result, attached to a trino — read straight off `rotom_replays`.
 *
 * The card is written from the POSTER's point of view: whoever attached the replay is
 * the left-hand side, and VICTORIA/DERROTA is relative to them, not to `side1`. A
 * replay where `winner` is null is a draw or an unfinished match, and the card says so
 * rather than defaulting to a loss.
 *
 * It measures its own width (`rk-bat`, a size container): the three-column layout
 * (poster, result, rival) folds to two columns below 470px, so the same card holds in
 * the 720px column and in a 360px pane.
 *
 * [deferred] No score line ("3 – 2"), format, duration or MVP Pokémon:
 * `rotom_replays` stores none of them — only the two sides, the winner and the
 * serialised replay — so they are omitted rather than invented. The
 * "Ver repetición" button is real: it deep-links into the Liga's replay viewer, which
 * already exists.
 */
export function BattleCard({ data, author }: { data: RookerBattle; author: RookerAuthor }) {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const rival = t("card.battle.rival")
  const mine = data.side1 === author.uuid ? data.side1 : data.side2
  const theirs = mine === data.side1 ? data.side2 : data.side1

  const decided = Boolean(data.winner)
  const won = decided && data.winner === mine

  const tone = !decided ? "text-rk-fg-muted" : won ? "text-rk-accent-ink" : "text-rk-bad-ink"
  const side = "grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-2"

  return (
    <div className="rk-bat overflow-hidden rounded-rk-card border border-rk-line bg-rk-card">
      <div className="flex items-center justify-between gap-2 border-b border-rk-line px-3.5 py-2.5">
        <span className="min-w-0 truncate font-rk-display text-[0.6875rem] font-bold uppercase leading-tight tracking-[.08em] text-rk-fg-muted">
          {t("card.battle.kicker")}
        </span>
        <span className="flex-none whitespace-nowrap text-[0.8125rem] text-rk-fg-muted">{relTime(data.createdAt)}</span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 px-3.5 py-3 rkb-470:grid-cols-[minmax(0,1fr)_auto] rkb-470:gap-x-3 rkb-470:gap-y-2">
        <div className={cn(side, !won && decided && "opacity-60")}>
          <Avatar
            user={{ uuid: mine, username: author.username, partnerPokemonId: null }}
            size={28}
            ring={false}
          />
          <span className="truncate font-bold text-rk-fg">{author.displayName || author.username}</span>
        </div>

        <div className="flex flex-col items-center gap-0.5 rkb-470:row-span-2 rkb-470:row-start-1 rkb-470:col-start-2">
          <span className={cn("inline-flex items-center gap-1.5 font-rk-display text-[1.0625rem] font-extrabold leading-none tracking-[.02em]", tone)}>
            <Icon name="sword" size={16} />
            {!decided ? t("card.battle.undecided") : won ? t("card.battle.victory") : t("card.battle.defeat")}
          </span>
          <span className="text-[0.6875rem] font-bold uppercase tracking-widest text-rk-fg-subtle">{t("card.battle.vs")}</span>
        </div>

        <div className={cn(side, decided && won && "opacity-60")}>
          <Avatar user={{ uuid: theirs, username: rival, partnerPokemonId: null }} size={28} ring={false} />
          <span className="truncate font-bold text-rk-fg">{rival}</span>
        </div>
      </div>

      <div className="px-3.5 pb-3">
        <Link
          href={`/smartrotom/liga/camaralucha/ver/${data.replayId}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-8 items-center gap-1.5 rounded-rk border border-rk-line-strong px-3 text-[0.8125rem] font-bold text-rk-fg transition-colors hover:bg-rk-elevated"
        >
          <Icon name="play" size={12} fill />
          {t("card.battle.viewReplay")}
        </Link>
      </div>
    </div>
  )
}
