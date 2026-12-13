"use client"

// PAPER. The ficha: one detail page for a medal, a competition or a logro. It is the right leaf
// facing a Sellos / Lista leaf, and the phone's ficha sheet (which portals out of the book, so
// the chapter's ink is set on its own root rather than inherited).

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { typesOf } from "@/app/smartrotom/pc/_utils/derive"
import { TYPE_LABELS } from "@/app/smartrotom/pokedex/_utils/typeColors"
import { usePokemonStore } from "@/stores/pokemonStore"
import { cn } from "@/lib/utils"
import type { LayoutMode } from "../../_utils/layout"
import { chapter, chapterVars } from "../../_utils/chapters"
import { docDate } from "../../_utils/dates"
import { badgeArt, fichaOf, fold, moveName, sealInk } from "../../_utils/medals"
import { replayFromAchievement } from "../../_utils/replay"
import { rarityInfo } from "../../_utils/tiers"
import type { FichaProps } from "../Leaf"
import { Bar, Button, Icon, Medal, Sprite, TypePill, WaxSeal } from "../ui"

const SEAL_SIZE: Record<LayoutMode, number> = { wide: 92, narrow: 76, compact: 54, phone: 92 }

const SEC =
  "mb-1 mt-3.5 flex items-baseline justify-between gap-2 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[0.9375rem] group-data-[mode=compact]/book:mb-0.5 group-data-[mode=compact]/book:mt-2 group-data-[mode=compact]/book:text-[0.8125rem]"

export function Ficha({ id, chapter: chapterKey, book }: FichaProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const format = useFormatter()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)

  if (!id) return null
  const achievement = book.achievements.get(id)
  const f = fichaOf(achievement, book.logros.get(id))
  if (!f) return null

  const category = fold(f.category)
  const sub = (f.subcategory ?? "").trim()
  const kind =
    category === "gimnasios"
      ? sub ? t("ficha.kind.gym", { sub }) : t("ficha.kind.gymBare")
      : category === "ligas"
        ? sub ? t("ficha.kind.liga", { sub }) : t("ficha.kind.ligaBare")
        : category === "frente batalla"
          ? t("ficha.kind.frente")
          : t("ficha.kind.logro", { category: f.category })

  const replay = achievement ? replayFromAchievement(achievement) : null
  const rarity = f.rarity === null ? null : rarityInfo(f.rarity, t)
  const showProgress = f.target > 1 && !f.done
  const pct = f.target > 0 ? Math.min(100, (f.progress / f.target) * 100) : 0
  const compact = book.layout.mode === "compact"

  return (
    <div style={chapterVars(chapter(chapterKey).accent)} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none items-center gap-4 border-b-2 border-ps-chapter pb-3.5 group-data-[mode=compact]/book:gap-2.5 group-data-[mode=compact]/book:pb-[7px]">
        <WaxSeal src={badgeArt(f.icon)} alt={f.name} earned={f.done} size={SEAL_SIZE[book.layout.mode]} tint={sealInk(f.id)} />
        <div className="min-w-0">
          <p className="font-ps-mono text-[0.71875rem] font-medium text-ps-chapter-deep">{kind}</p>
          <h2 className="font-ps-ceremony text-[1.6875rem] font-normal leading-[1.1] group-data-[mode=narrow]/book:text-2xl group-data-[mode=compact]/book:mt-[3px] group-data-[mode=compact]/book:text-[1.1875rem]">
            {f.name}
          </h2>
          {f.done ? (
            <p className="ps-num mt-1.5 flex items-center gap-1.5 font-ps-mono text-xs font-medium text-ps-ink-soft group-data-[mode=compact]/book:mt-[3px] group-data-[mode=compact]/book:text-[0.6875rem]">
              <Icon name="check" className="h-3.5 w-3.5" />
              {t("ficha.sealedOn", { date: docDate(f.completedAt, locale) })}
            </p>
          ) : (
            <p className="mt-1.5 flex items-center gap-1.5 font-ps-mono text-xs font-medium text-ps-ink-faint">
              <Icon name="lock" className="h-3.5 w-3.5" />
              {t("ficha.pendingSeal")}
            </p>
          )}
          {f.done && book.uv && (
            <p className="ps-num mt-1 font-ps-mono text-[0.6875rem] font-semibold text-ps-teal-deep">
              {t("uv.verified", { date: docDate(f.completedAt, locale) })}
            </p>
          )}
        </div>
      </div>

      {f.description && (
        <p
          className={cn(
            "mb-2.5 mt-3 flex-none text-[0.8125rem] leading-snug text-ps-ink-soft",
            "group-data-[mode=compact]/book:my-1.5 group-data-[mode=compact]/book:line-clamp-2 group-data-[mode=compact]/book:text-xs",
          )}
        >
          {f.description}
        </p>
      )}

      {(f.tier || rarity) && (
        <ul className="flex flex-none flex-wrap items-center gap-x-3.5 gap-y-2 text-xs group-data-[mode=compact]/book:gap-x-2.5 group-data-[mode=compact]/book:gap-y-1 group-data-[mode=compact]/book:text-[0.71875rem]">
          {f.tier && (
            <li className="flex items-center gap-1.5">
              <Medal tier={f.tier} size={24} />
              <span>{t(`tiers.${f.tier}`)}</span>
              {f.points !== null && (
                <b className="ps-num font-ps font-semibold text-ps-gild-ink">{t("ficha.points", { n: f.points })}</b>
              )}
            </li>
          )}
          {rarity && f.rarity !== null && (
            <li className="flex items-baseline gap-1.5">
              <span className={cn("font-semibold", rarity.className)}>
                {rarity.label} · {t("common.percent", { pct: format.number(f.rarity, { maximumFractionDigits: 1 }) })}
              </span>
              <small className="text-[0.6875rem] text-ps-ink-faint group-data-[mode=compact]/book:hidden">
                {t("ficha.rarityOf")}
              </small>
            </li>
          )}
        </ul>
      )}

      {showProgress && (
        <div className="mt-3.5 flex-none group-data-[mode=compact]/book:mt-[7px]">
          <p className="mb-1.5 flex items-baseline justify-between gap-2 text-[0.78125rem] text-ps-ink-soft">
            <span>{t("ficha.progress")}</span>
            <b className="ps-num font-ps font-semibold text-ps-ink">
              {format.number(f.progress)} / {format.number(f.target)}
            </b>
          </p>
          <Bar value={pct} label={t("ficha.progress")} />
          <p className="mt-1.5 text-[0.71875rem] text-ps-ink-soft">{t("ficha.missing", { n: format.number(f.missing) })}</p>
        </div>
      )}

      {f.done && f.team.length > 0 && (
        <>
          <h3 className={SEC}>{t("ficha.teamTitle")}</h3>
          <ul className="flex-none group-data-[mode=compact]/book:flex group-data-[mode=compact]/book:gap-1">
            {f.team.slice(0, 6).map((mon, i) => {
              const types = typesOf(mon, speciesByDex).map((type) => TYPE_LABELS[type] ?? type)
              const moves = (mon.moves ?? [])
                .map(moveName)
                .filter((m): m is string => !!m)
                .slice(0, 2)
              return (
                <li
                  key={`${mon.dex}-${i}`}
                  className="flex items-center gap-[9px] border-b border-dashed border-ps-ink/22 py-1 last:border-b-0 group-data-[mode=compact]/book:border-0 group-data-[mode=compact]/book:p-0"
                >
                  <Sprite dex={mon.dex} form={mon.form} palette={mon.palette} name="" size={compact ? 40 : 36} />
                  <span className="min-w-0 group-data-[mode=compact]/book:hidden">
                    <span className="block w-32 font-ps-ceremony text-[0.90625rem]">
                      {mon.name || mon.species}
                      <small className="ps-num ml-1 font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">
                        {t("common.level", { level: mon.level })}
                      </small>
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1 group-data-[mode=compact]/book:hidden">
                    {types.map((type, ti) => (
                      <TypePill key={`${ti}-${type}`} type={type} />
                    ))}
                  </span>
                  <span className="ml-auto whitespace-nowrap font-ps-mono text-[0.6875rem] font-medium text-ps-ink-soft group-data-[mode=compact]/book:hidden group-data-[mode=narrow]/book:hidden group-data-[mode=phone]/book:hidden">
                    {moves.join(" · ")}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <div className="mt-auto flex-none pt-4 group-data-[mode=compact]/book:pt-1.5">
        {replay ? (
          <Button variant="paper" size="md" onClick={() => book.replay(replay, f.name)}>
            <Icon name="play" className="h-4 w-4" />
            {t("ficha.replay")}
          </Button>
        ) : f.done ? (
          <p className="text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{t("ficha.noReplay")}</p>
        ) : (
          <p className="text-[0.71875rem] leading-[1.4] text-ps-ink-soft">{t("ficha.pendingNote")}</p>
        )}
      </div>
    </div>
  )
}
